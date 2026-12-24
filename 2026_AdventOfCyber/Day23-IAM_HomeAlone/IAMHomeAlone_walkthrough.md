# **Day 23: IAM Home Alone**
Room: https://tryhackme.com/room/awssecurity-aoc2026-qajqc5u42z

**Author:** xG//05t\
**Date:** December 23, 2026\
**Event:** Advent of Cyber 2026 (TryHackMe)

> **Disclaimer:** This walkthrough is for educational purposes only. All activity took place inside the TryHackMe Advent of Cyber 2026 lab environment, against the AWS account the room deploys for the fictional Wareville scenario.

> **Note:** The room is written around the AWS Console. This walkthrough runs the same path from CloudShell with the AWS CLI, and section 6 shows the console route with screenshots. The image links are relative to the `Day23-IAM_HomeAlone` folder, so keep this file there for them to load. The account ID `312871631271` belongs to this deployment. Commands that need the account ID use `$ACCOUNT_ID`, so they work unchanged in your own. Task 1 and Task 6 are story only.

# **The Story**

Techo's hideout is confirmed: the Wareville Power Plant. McSkidy is ready to go, but Echo stops her. The plant's systems are in lockdown, the controls live in a cloud account, and Techo has locked them both out.

McSkidy remembers an old temp account. Techo ignored it, most likely because it looks like a service account. It still works, and it gives them a way back in.

The room's learning objectives:

1. Enumerate IAM users, policies and roles from the AWS Console.
2. Understand what IAM role assumption ("Switch Role") does and perform it.
3. Read objects out of an S3 bucket.
4. Use the Lambda console Test feature to run a function.

# **Summary**

Day 23 climbs from a forgotten temp user to control of the Power Plant by assuming IAM roles. The user's policy, `TempUserPolicy`, allows `sts:AssumeRole` on `PowerPlantAuditRole`. That role reads an S3 bucket holding an access code, `TechoWasHere99`, and a note naming a second role, `PowerPlantOpsRole`. The second role can invoke one Lambda function, `PowerPlantUnlock`. Invoked with the access code, the function unlocks every system and returns the flag, `THM{th3_f1n4l_sh0wd0wn}`. No software vulnerability is involved. Every step uses a permission somebody granted.

| Task | Question | Answer |
|---|---|---|
| 2: Enumeration | How many IAM users are there in total in this account? | `6` |
| 3: Finding A Way | What is the name of the first role you found? | `PowerPlantAuditRole` |
| 4: Escalation | What is the access code you found inside the vault? | `TechoWasHere99` |
| 4: Escalation | What is the name of the second role, the one found in the vault file? | `PowerPlantOpsRole` |
| 5: Unlock | What is the flag returned once the Power Plant is unlocked? | `THM{th3_f1n4l_sh0wd0wn}` |

# **Attack Chain**

```
Foothold                              IAM user 312871631271 (forgotten temp account)
          |
          v
Enumeration                           aws iam list-users          -> 6 users
                                      aws iam get-policy-version  -> TempUserPolicy
                                      sts:AssumeRole on PowerPlantAuditRole
          |
          v
Hop 1                                 aws sts assume-role -> PowerPlantAuditRole
                                      s3:ListBucket, s3:GetObject on the vault
          |
          v
Loot the Vault                        s3://wareville-powerplant-vault-<ACCOUNT_ID>/
                                      password.txt   -> TechoWasHere99
                                      ops-access.txt -> PowerPlantOpsRole
          |
          v
Hop 2                                 aws sts assume-role -> PowerPlantOpsRole
                                      lambda:InvokeFunction on PowerPlantUnlock
          |
          v
Read the Function                     index.py -> event key is "password"
          |
          v
Unlock                                {}                              -> ACCESS DENIED
                                      {"password":"TechoWasHere99"}   -> ACCESS GRANTED
                                      THM{th3_f1n4l_sh0wd0wn}
```

# **1. IAM in Brief**

| Term | Meaning | Example here |
|---|---|---|
| User | A long-term identity that logs in directly | `312871631271`, `mcskidy`, `techo` |
| Group | A set of users that share policies | `LabReadOnly` |
| Policy | A JSON document listing allowed or denied actions on resources | `TempUserPolicy` |
| Role | An identity with no password or access keys of its own, assumed for a limited time | `PowerPlantAuditRole` |

A role carries two kinds of policy, and they answer different questions:

| Policy | Question it answers |
|---|---|
| Trust policy | Who may become this role? |
| Permissions policy | What can the role do once assumed? |

Assuming a role swaps permissions. It does not add them. While acting as a role, the caller has the role's permissions only, and the original ones return on leaving it.

# **2. Enumeration**

## **2.1 The Account**

Open CloudShell from the console and store the account ID, which later commands reuse:

```
~ $ aws sts get-caller-identity --query Account --output text
312871631271
~ $ ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
```

In this lab the temp user is named after the account ID, so `$ACCOUNT_ID` also works as the username.

## **2.2 Users**

```
~ $ aws iam list-users
```

The output, reduced to the useful fields:

| UserName | Created (UTC) | PasswordLastUsed |
|---|---|---|
| `000000000000` | 2026-12-23 20:39:08 | None |
| `111111111111` | 2026-12-23 20:39:08 | None |
| `312871631271` | 2026-12-23 18:37:52 | 2026-12-23 23:27:34 |
| `echo` | 2026-12-23 20:39:08 | None |
| `mcskidy` | 2026-12-23 20:39:08 | None |
| `techo` | 2026-12-23 20:39:08 | None |

Three names are bare 12-digit numbers, the same format as an AWS account ID. That fits McSkidy's guess that Techo ignored the temp account as a service account. `312871631271` is the foothold, the only user with a recorded console sign-in and the only one in a group.

To get the count without reading the JSON:

```
aws iam list-users --query 'length(Users)'
```

**Task 2 Q1:** How many IAM users are there in total in this account? `6`

## **2.3 Groups**

```
~ $ aws iam list-groups-for-user --user-name $ACCOUNT_ID
{
    "Groups": [
        {
            "Path": "/",
            "GroupName": "LabReadOnly",
            "GroupId": "AGPAURWE2HGTTM4GM5EKQ",
            "Arn": "arn:aws:iam::312871631271:group/LabReadOnly",
            "CreateDate": "2026-12-23T18:37:51+00:00"
        }
    ]
}
```

# **3. Finding a Way**

## **3.1 The User's Policy**

The user's `Permissions` tab in the console lists `TempUserPolicy`, a customer managed policy attached directly to the user (section 6.1). The CLI equivalent:

```
aws iam list-attached-user-policies --user-name $ACCOUNT_ID
```

Policies are versioned, so find the default version first:

```
~ $ aws iam get-policy --policy-arn arn:aws:iam::$ACCOUNT_ID:policy/TempUserPolicy
{
    "Policy": {
        "PolicyName": "TempUserPolicy",
        "PolicyId": "ANPAURWE2HGTRKS7A5M2O",
        "Arn": "arn:aws:iam::312871631271:policy/TempUserPolicy",
        "Path": "/",
        "DefaultVersionId": "v1",
        "AttachmentCount": 1,
        "PermissionsBoundaryUsageCount": 0,
        "IsAttachable": true,
        "Description": "This is just temporary.",
        "CreateDate": "2026-12-23T20:40:06+00:00",
        "UpdateDate": "2026-12-23T20:40:06+00:00",
        "Tags": []
    }
}
```

The description reads `This is just temporary.` Then read the document itself:

```
~ $ aws iam get-policy-version --policy-arn arn:aws:iam::$ACCOUNT_ID:policy/TempUserPolicy --version-id v1
```

Most statements allow IAM lookups, plus `sts:GetCallerIdentity` and CloudShell access. Two allow role assumption:

```json
{
    "Action": [
        "sts:AssumeRole"
    ],
    "Resource": "arn:aws:iam::312871631271:role/PowerPlantAuditRole",
    "Effect": "Allow",
    "Sid": "AssumeRoleA"
},
{
    "Action": [
        "sts:AssumeRole"
    ],
    "Resource": "arn:aws:iam::312871631271:role/PowerPlantOpsRole",
    "Effect": "Allow",
    "Sid": "AssumeRoleB"
}
```

The rest of the policy also points at the first role. `IAMInspectRoleAPolicy` grants `iam:GetRole`, `iam:ListRolePolicies` and `iam:GetRolePolicy` on `PowerPlantAuditRole` alone.

> **Note:** `AssumeRoleB` gives away the second role before the vault is opened. Section 4.4 covers what that changes.

## **3.2 The Roles**

```
~ $ aws iam list-roles --query "Roles[?starts_with(RoleName,'PowerPlant')].RoleName" --output table
--------------------------
|        ListRoles       |
+------------------------+
|  PowerPlantAuditRole   |
|  PowerPlantOpsRole     |
|  PowerPlantUnlockRole  |
+------------------------+
```

The `--query` filter keeps only roles whose names start with `PowerPlant`, 3 of the 25 in the account. `get-role` on each one shows its trust policy:

```
~ $ aws iam get-role --role-name PowerPlantAuditRole
~ $ aws iam get-role --role-name PowerPlantOpsRole
~ $ aws iam get-role --role-name PowerPlantUnlockRole
```

The `AssumeRolePolicyDocument` for `PowerPlantAuditRole`:

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Principal": {
                "AWS": "arn:aws:iam::312871631271:user/312871631271"
            },
            "Action": "sts:AssumeRole"
        }
    ]
}
```

The three trust policies side by side:

| Role | Trusted principal | Reachable by the temp user |
|---|---|---|
| `PowerPlantAuditRole` | user `312871631271` | Yes |
| `PowerPlantOpsRole` | role `PowerPlantAuditRole` and user `312871631271` | Yes |
| `PowerPlantUnlockRole` | service `lambda.amazonaws.com` | No |

The user's policy allows the call and the role's trust policy names the user, so the first hop is open. `PowerPlantUnlockRole` trusts only the Lambda service, which marks it as an execution role for a function and not a target for a user.

> **Note:** If `get-role` returns `AccessDenied` on the last two roles, run it again after section 4.1. `PowerPlantAuditRole` holds `iam:GetRole` on every role.

**Task 3 Q1:** What is the name of the first role you found? `PowerPlantAuditRole`

# **4. Escalation**

## **4.1 Assuming the Audit Role**

`assume-role` returns three temporary values: an access key ID, a secret access key and a session token. Capture them in one variable, then export each one:

```bash
CREDS=$(aws sts assume-role \
      --role-arn arn:aws:iam::$ACCOUNT_ID:role/PowerPlantAuditRole \
      --role-session-name escalation \
      --query 'Credentials.[AccessKeyId,SecretAccessKey,SessionToken]' \
      --output text)
export AWS_ACCESS_KEY_ID=$(echo $CREDS | awk '{print $1}')
export AWS_SECRET_ACCESS_KEY=$(echo $CREDS | awk '{print $2}')
export AWS_SESSION_TOKEN=$(echo $CREDS | awk '{print $3}')
```

| Part | Function |
|---|---|
| `--role-arn` | The role to become |
| `--role-session-name` | A label for the session. It appears in the assumed identity's ARN and in CloudTrail |
| `--query 'Credentials.[...]'` | Keeps only the three values, in a fixed order |
| `export AWS_...` | The CLI reads these variables ahead of its default credentials, so every later command runs as the role |

The commands print nothing on success. Confirm the switch with:

```
aws sts get-caller-identity
```

The ARN should now contain `assumed-role/PowerPlantAuditRole/escalation`. To drop the role and return to the temp user, run:

```
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN
```

## **4.2 What the Audit Role Can Do**

```
~ $ aws iam list-role-policies --role-name PowerPlantAuditRole
{
    "PolicyNames": [
        "PowerPlantAuditAccess"
    ]
}
~ $ aws iam get-role-policy --role-name PowerPlantAuditRole --policy-name PowerPlantAuditAccess
```

| Sid | Actions | Resource |
|---|---|---|
| `S3ListOwnBuckets` | `s3:ListAllMyBuckets`, `s3:GetBucketLocation` | `*` |
| `S3ReadVault` | `s3:ListBucket`, `s3:GetObject` | `wareville-powerplant-vault-312871631271` and its objects |
| `CloudShellAccess` | `cloudshell:*` | `*` |
| `STSIdentity` | `sts:GetCallerIdentity` | `*` |
| `AssumeRoleB` | `sts:AssumeRole` | `PowerPlantOpsRole` |
| `IAMExploreRoles` | `iam:ListRoles`, `iam:GetRole`, `iam:ListRolePolicies`, `iam:GetRolePolicy`, `iam:ListAttachedRolePolicies` | `*` |

`S3ReadVault` is the new access. It names the bucket in full, so there is no need to search for it.

## **4.3 The Vault**

```
~ $ aws s3 ls s3://wareville-powerplant-vault-$ACCOUNT_ID/
2026-12-23 20:39:48        105 ops-access.txt
2026-12-23 20:39:48         15 password.txt
2026-12-23 20:39:48         90 powerplant-status.txt
2026-12-23 20:39:48        127 techo-notes.txt
```

A trailing `-` tells `aws s3 cp` to write the object to the terminal instead of a file:

```
~ $ aws s3 cp s3://wareville-powerplant-vault-$ACCOUNT_ID/password.txt -
TechoWasHere99
~ $ aws s3 cp s3://wareville-powerplant-vault-$ACCOUNT_ID/ops-access.txt -
Ops role for PowerPlant systems: PowerPlantOpsRole
Assume it if you actually need to touch the controls.
```

One file holds the access code and the other names the role that uses it. The other two are story, not steps.

`powerplant-status.txt`:

```
PowerPlant control systems: LOCKED
Last operator session: Techo
Reason: Security Lockdown
```

`techo-notes.txt`:

```
Personal log
This should take care of any unwanted interference.
Keep the access code off any system that syncs to the others.
```

Techo's own note says to keep the access code off shared systems. He stored it in the same bucket, two files away.

**Task 4 Q1:** What is the access code you found inside the vault? `TechoWasHere99`

**Task 4 Q2:** What is the name of the second role, the one found in the vault file? `PowerPlantOpsRole`

## **4.4 Assuming the Ops Role**

Still acting as `PowerPlantAuditRole`, read the next role's permissions before taking it:

```
~ $ aws iam list-role-policies --role-name PowerPlantOpsRole
{
    "PolicyNames": [
        "PowerPlantOpsAccess"
    ]
}
~ $ aws iam get-role-policy --role-name PowerPlantOpsRole --policy-name PowerPlantOpsAccess
```

| Sid | Actions | Resource |
|---|---|---|
| `ListFunctions` | `lambda:ListFunctions` | `*` |
| `ReadAndInvokeLabLambdaOnly` | `lambda:GetFunction`, `lambda:GetFunctionConfiguration`, `lambda:InvokeFunction` | function `PowerPlantUnlock` in `us-east-1` |
| `CloudShellAccess` | `cloudshell:*` | `*` |
| `STSIdentity` | `sts:GetCallerIdentity` | `*` |

This is the role's only policy, and it allows running exactly one function. It grants no S3 or IAM access, so read the vault before switching. Then repeat the pattern from 4.1:

```bash
CREDS=$(aws sts assume-role \
      --role-arn arn:aws:iam::$ACCOUNT_ID:role/PowerPlantOpsRole \
      --role-session-name hop2 \
      --query 'Credentials.[AccessKeyId,SecretAccessKey,SessionToken]' \
      --output text)
export AWS_ACCESS_KEY_ID=$(echo $CREDS | awk '{print $1}')
export AWS_SECRET_ACCESS_KEY=$(echo $CREDS | awk '{print $2}')
export AWS_SESSION_TOKEN=$(echo $CREDS | awk '{print $3}')
```

Using one role to assume another is called role chaining. AWS limits a chained session to one hour.

> **Note:** The chain is not the only route. `TempUserPolicy` allows `sts:AssumeRole` on `PowerPlantOpsRole`, and that role trusts the temp user directly. The Audit role is what opens the vault: its policy grants the S3 access that reads `password.txt`, and `TempUserPolicy` grants none.

# **5. Unlock**

## **5.1 Reading the Function**

The Ops role holds `lambda:GetFunction`, so the source is readable before anything runs. In the console it sits under the function's `Code` tab. The start of `index.py`:

```python
import boto3, os

ssm = boto3.client('ssm')

COMPONENTS = [
    "Reactor Core",
    "Cooling System",
    "Turbine Control",
    "Main Gate",
    "Security Doors",
]

def handler(event, context):
    expected = os.environ['EXPECTED_PASSWORD']
    password = (event or {}).get('password', '')

    if not password or password != expected:
        [...]
```

| Line | What it tells us |
|---|---|
| `(event or {}).get('password', '')` | The function reads the access code from an event key named `password` |
| `os.environ['EXPECTED_PASSWORD']` | The correct code is stored in an environment variable on the function |
| `if not password or password != expected` | A missing code and a wrong code take the same denied path |

The first line gives the exact JSON to send: `{"password":"<code>"}`.

> **Note:** The second line points to a shortcut. `lambda:GetFunctionConfiguration`, which the Ops role also holds, returns a function's environment variables. This command should print the access code without opening the vault. It was not run during this solve:
>
> ```
> aws lambda get-function-configuration --function-name PowerPlantUnlock --query 'Environment.Variables.EXPECTED_PASSWORD' --output text
> ```
>
> Combined with the direct route in section 4.4, that would take the temp user to the flag through one role instead of two.

## **5.2 Without the Code**

Invoke the function with an empty payload to see how it responds:

```
~ $ aws lambda invoke \
>       --function-name PowerPlantUnlock \
>       --payload '{}' \
>       --cli-binary-format raw-in-base64-out \
>       response.json && python3 -m json.tool response.json
{
    "StatusCode": 200,
    "ExecutedVersion": "$LATEST"
}
{
    "status": "ACCESS DENIED",
    "message": "Invalid or missing access code. PowerPlant systems remain locked.",
    "components": [
        "[ ] Reactor Core - LOCKED",
        "[ ] Cooling System - LOCKED",
        "[ ] Turbine Control - LOCKED",
        "[ ] Main Gate - LOCKED",
        "[ ] Security Doors - LOCKED"
    ]
}
```

| Part | Function |
|---|---|
| `--payload` | The JSON event passed to the function |
| `--cli-binary-format raw-in-base64-out` | Lets AWS CLI v2 take the payload as raw JSON instead of base64 |
| `response.json` | The file that receives the function's return value |
| `python3 -m json.tool` | Pretty prints that file |

There are two results here. The first block comes from the Lambda service: `StatusCode` 200 means IAM allowed the call and the function ran. The second comes from the function's own code, which rejected the request. The `ACCESS DENIED` is an application check, not an IAM denial, so the role is correct and only the input is missing.

## **5.3 With the Code**

Pass the access code from the vault under the `password` key found in 5.1:

```
~ $ aws lambda invoke \
>       --function-name PowerPlantUnlock \
>       --payload '{"password":"TechoWasHere99"}' \
>       --cli-binary-format raw-in-base64-out \
>       response.json && python3 -m json.tool response.json
{
    "StatusCode": 200,
    "ExecutedVersion": "$LATEST"
}
{
    "status": "ACCESS GRANTED",
    "components": [
        "[X] Reactor Core - UNLOCKED",
        "[X] Cooling System - UNLOCKED",
        "[X] Turbine Control - UNLOCKED",
        "[X] Main Gate - UNLOCKED",
        "[X] Security Doors - UNLOCKED"
    ],
    "flag": "THM{th3_f1n4l_sh0wd0wn}"
}
```

**Task 5 Q1:** What is the flag returned once the Power Plant is unlocked? `THM{th3_f1n4l_sh0wd0wn}`

# **6. The Console Route**

The same path through the AWS Console, as the room teaches it.

## **6.1 Users and the Policy**

`IAM` > `Users` gives the Task 2 answer in the page heading. Only `312871631271` belongs to a group or shows any activity.

![IAM users page listing six users](Task2-Enumeration/2.jpg)

Open `312871631271` > `Permissions` and expand `TempUserPolicy`. The `Attached via` column reads `Directly`, and the `AssumeRoleA` statement names the first role.

![TempUserPolicy expanded at the AssumeRoleA statement](Task2-Enumeration/3.jpg)

## **6.2 The Roles**

`IAM` > `Roles` lists 25 roles, and the `PowerPlant` ones sort together.

![The three PowerPlant roles and their trusted entities](Task3-FindingAWay/1.jpg)

The `Trusted entities` column shows only `Account: 312871631271` for the Audit and Ops roles. Open a role's `Trust relationships` tab to see exactly who is trusted. For `PowerPlantAuditRole` it is one user:

![PowerPlantAuditRole trust policy](Task3-FindingAWay/3.jpg)

The `Permissions` tab shows the vault access waiting on the other side:

![PowerPlantAuditAccess policy showing the vault bucket](Task3-FindingAWay/2.jpg)

## **6.3 First Switch**

Open the username menu in the top right, choose `Switch role` and enter the account ID and role name. The display name and color are labels for the navigation bar.

![Switch Role form for PowerPlantAuditRole](Task4-Escalation/1.jpg)

`S3` > `wareville-powerplant-vault-312871631271` now lists the four files. Select one and use `Open` or `Download` to read it.

![Vault bucket with four objects](Task4-Escalation/3.jpg)

## **6.4 Second Switch**

`ops-access.txt` names `PowerPlantOpsRole`. Its `Permissions` tab shows what the role can reach:

![PowerPlantOpsAccess policy showing the Lambda permissions](Task4-Escalation/4.jpg)

Switch again with the same form:

![Switch Role form for PowerPlantOpsRole](Task4-Escalation/5.jpg)

## **6.5 Running the Function**

Open `Lambda` in `us-east-1` and choose `PowerPlantUnlock`. The `Code` tab shows the source covered in section 5.1:

![index.py in the Lambda code editor](Task5-Unlock/1.jpg)

Create a test event named `PowerPlantTest` with empty JSON and run it. The function returns `ACCESS DENIED`:

![Test result with ACCESS DENIED](Task5-Unlock/3.jpg)

Change the event JSON to carry the access code and run it again:

![Test event JSON holding the password key](Task5-Unlock/4.jpg)

![Response with ACCESS GRANTED and the flag](Task5-Unlock/5.jpg)

## **6.6 How the Two Routes Differ**

The two routes authorize the second hop differently:

| | CLI in this walkthrough | Console `Switch role` |
|---|---|---|
| Credentials that authorize hop 2 | `PowerPlantAuditRole` | The original user, `312871631271` |
| Permission used | `AssumeRoleB` in `PowerPlantAuditAccess` | `AssumeRoleB` in `TempUserPolicy` |
| Trust policy entry matched | role `PowerPlantAuditRole` | user `312871631271` |

The console always checks a switch against the identity that signed in, even while another role is active. The duplicate `AssumeRoleB` statement and the second principal in the `PowerPlantOpsRole` trust policy are what let both routes work.

# **7. Why It Worked**

| Condition | Evidence |
|---|---|
| An old temporary account still worked | McSkidy's login in Task 2, and a policy described as `This is just temporary.` |
| A low-privilege user could assume more capable roles | `AssumeRoleA` and `AssumeRoleB` |
| A secret sat in plaintext in a readable bucket | `password.txt` in the vault |
| The same bucket named the next role | `ops-access.txt` |
| The function's password sat in an environment variable | `os.environ['EXPECTED_PASSWORD']` in `index.py` |

Each permission looks narrow on its own. The Audit role reads one bucket and the Ops role runs one function. The escalation comes from the path between them.

# **8. Command Reference**

| Step | Acting as | Command | Purpose |
|---|---|---|---|
| 2.2 | Temp user | `aws iam list-users` | Count the users |
| 2.3 | Temp user | `aws iam list-groups-for-user` | Check group membership |
| 3.1 | Temp user | `aws iam get-policy-version` | Read `TempUserPolicy` |
| 3.2 | Temp user | `aws iam list-roles`, `aws iam get-role` | Find roles and their trust policies |
| 4.1 | Temp user | `aws sts assume-role` | Become `PowerPlantAuditRole` |
| 4.3 | Audit role | `aws s3 ls`, `aws s3 cp` | Read the vault |
| 4.4 | Audit role | `aws sts assume-role` | Become `PowerPlantOpsRole` |
| 5.3 | Ops role | `aws lambda invoke` | Unlock the plant |

# **9. Findings**

| Finding | Value | Source |
|---|---|---|
| AWS account | `312871631271` | Section 2.1 |
| Foothold | IAM user `312871631271`, group `LabReadOnly` | Sections 2.2 and 2.3 |
| IAM users | `6` | Task 2 Q1 |
| User policy | `TempUserPolicy` (v1) | Section 3.1 |
| First role | `PowerPlantAuditRole` | Task 3 Q1 |
| Bucket | `wareville-powerplant-vault-312871631271` | Section 4.2 |
| Access code | `TechoWasHere99` | Task 4 Q1 |
| Second role | `PowerPlantOpsRole` | Task 4 Q2 |
| Lambda function | `PowerPlantUnlock` in `us-east-1` | Section 4.4 |
| Event key | `password` | Section 5.1 |
| Flag | `THM{th3_f1n4l_sh0wd0wn}` | Task 5 Q1 |

# **References**

- AWS, IAM roles: https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html
- AWS, Switch to a role (console): https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-console.html
- AWS, Switch to a role (CLI): https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_switch-role-cli.html
- AWS, Lambda GetFunctionConfiguration: https://docs.aws.amazon.com/lambda/latest/api/API_GetFunctionConfiguration.html

# **Epilogue**

Techo locked the plant and overlooked the spare key. One forgotten temp account led to an audit role, the audit role opened a vault, and the vault held both the code and the name of the role that could use it. Reactor core, cooling, turbines, gate and doors are all back under McSkidy's control. Echo is already heading for the door. Techo might still be inside.
