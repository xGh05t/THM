#!/bin/bash
# call-ecto1.sh - dual CLI/CGI script.

QUOTES_FILE="/var/www/ecto1/quotes.txt"

urldecode() {
    local data="${1//+/ }"
    printf '%b' "${data//%/\\x}"
}

random_quote() {
    local quotes=()
    while IFS= read -r line; do
        [ -n "$line" ] && quotes+=("$line")
    done < "$QUOTES_FILE"
    local count=${#quotes[@]}
    if [ "$count" -gt 0 ]; then
        echo "${quotes[$((RANDOM % count))]}"
    else
        echo "Hello there."
    fi
}

reply() {
    local input="$1"
    local input_lc="${input,,}"

    # Prio 1. Flag trigger
    if [[ "$input_lc" =~ (secret|code|password|christmas|xmas|santa|holiday|winter) ]]; then
        echo "Glad you asked, I have something for you: THM{m3rry_chr1stm4s_mcsk1dy}"
        return
    fi

    # Prio 2. SW quotes
    if [[ "$input_lc" =~ (general|kenobi|star wars) ]]; then
        random_quote
        return
    fi

    # Prio 3. Old names callback
    if [[ "$input_lc" =~ (eliza|techno) ]]; then
        echo "That name sounds familiar."
        return
    fi

    # Prio 4. McSkidy reference
    if [[ "$input_lc" =~ mcskidy ]]; then
        echo "Glad you're back, McSkidy. We haven't spoken in such a long time."
        return
    fi

    # Prio 3. Old names callback
    if [[ "$input_lc" =~ (eliza|techno) ]]; then
        echo "That name sounds familiar."
        return
    fi

    # Prio 4. McSkidy reference
    if [[ "$input_lc" =~ mcskidy ]]; then
        echo "Glad you're back, McSkidy. We haven't spoken in such a long time."
        return
    fi

    # Prio 5. Date/time reference
    if [[ "$input_lc" =~ (date|time|year|today) ]]; then
        local now
        now=$(date "+%A, %B %d, %Y at %H:%M")
        echo "${now}... ohh, it's been that long?"
        return
    fi

    # Prio 6. Greeting
    local greeting_re='\<(hi|hey)\>|hello'
    if [[ "$input_lc" =~ $greeting_re ]]; then
        echo "Hey! Go ahead, ask me anything."
        return
    fi

    # Prio 7. Identity/purpose
    if [[ "$input_lc" =~ (stats|info|description|status|propert|who are you|what are you|what do you do|help|purpose) ]]; then
        echo "Hi, I am ECTO1, your helpful assistant. I am designed to answer all your questions and queries in a natural language."
        return
    fi

    # Prio 8. Farewell
    if [[ "$input_lc" =~ (bye|goodbye|exit|quit) ]]; then
        echo "Goodbye. Talk to you later."
        return
    fi

    # 9. ELIZA-style generic fallback
    local fallback=(
        "Interesting. Tell me more."
        "Why do you say that?"
        "Hmm, go on."
        "I'm not sure I follow. Can you rephrase?"
        "That's an interesting thought."
        "Please continue."
    )
    echo "${fallback[$((RANDOM % ${#fallback[@]}))]}"
}

sleep_thinking() {
    local ms=$(( (RANDOM % 1701) + 800 ))  # 800-2500 ms
    local sec
    sec=$(printf "%d.%03d" $((ms/1000)) $((ms%1000)))
    sleep "$sec"
}

if [ -n "$GATEWAY_INTERFACE" ]; then
    # Running as CGI
    read -n "${CONTENT_LENGTH:-0}" POST_DATA <&0
    RAW="${POST_DATA#message=}"
    MESSAGE="$(urldecode "$RAW")"

    sleep_thinking

    echo "Content-Type: text/plain"
    echo ""
    reply "$MESSAGE"
else
    # Running directly from the CLI
    echo "ECTO1 - type a message (Ctrl+C to quit):"
    read -r MESSAGE
    reply "$MESSAGE"
fi
