const WHALE_THRESHOLD = 150;

let countdownTimer = null;

async function loadDashboard() {
    const resp = await fetch('/dashboard/api/me');
    if (resp.status === 401) {
        window.location.href = '/auth/login';
        return;
    }
    const data = await resp.json();

    document.getElementById('nav-username').textContent = data.username;
    document.getElementById('balance').textContent = data.balance.toLocaleString(undefined, { maximumFractionDigits: 2 });

    const tierBadge = document.getElementById('tier-badge');
    tierBadge.textContent = data.tier;
    tierBadge.className = 'tier-badge ' + data.tier.toLowerCase();

    const tbody = document.querySelector('#prices-table tbody');
    tbody.innerHTML = '';
    for (const p of data.prices) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${p.symbol}</td><td class="price-val">$${p.price_usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>`;
        tbody.appendChild(tr);
    }

    const claimBtn = document.getElementById('claim-btn');
    const claimStatus = document.getElementById('claim-status');
    if (countdownTimer) clearInterval(countdownTimer);

    if (data.canClaim) {
        claimBtn.disabled = false;
        claimStatus.textContent = 'Reward is available to claim now.';
    } else {
        claimBtn.disabled = true;
        let remaining = data.secondsUntilClaim;
        function updateCountdown() {
            const h = Math.floor(remaining / 3600);
            const m = Math.floor((remaining % 3600) / 60);
            const s = remaining % 60;
            claimStatus.textContent = `Next claim in: ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
            if (remaining <= 0) {
                clearInterval(countdownTimer);
                claimBtn.disabled = false;
                claimStatus.textContent = 'Reward is available to claim now.';
            }
            remaining--;
        }
        updateCountdown();
        countdownTimer = setInterval(updateCountdown, 1000);
    }

    const pct = Math.min(100, (data.balance / WHALE_THRESHOLD) * 100);
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('progress-label').textContent =
        `${data.balance.toLocaleString()} / ${WHALE_THRESHOLD.toLocaleString()} PONZI`;

    const vaultBtn = document.getElementById('vault-btn');
    vaultBtn.disabled = data.balance < WHALE_THRESHOLD;
}

document.getElementById('claim-btn').addEventListener('click', async () => {
    const btn = document.getElementById('claim-btn');
    btn.disabled = true;
    const status = document.getElementById('claim-status');
    try {
        const resp = await fetch('/claim', { method: 'POST' });
        const json = await resp.json();
        if (resp.ok) {
            status.textContent = `Claimed! +${json.reward} PONZI. PONZI price: $${json.priceSnapshot}`;
            await loadDashboard();
        } else {
            status.textContent = json.error || 'Claim failed.';
            btn.disabled = false;
        }
    } catch (e) {
        status.textContent = 'Network error.';
        btn.disabled = false;
    }
});

document.getElementById('vault-btn').addEventListener('click', async () => {
    const result = document.getElementById('vault-result');
    result.classList.add('hidden');
    try {
        const resp = await fetch('/vault');
        const json = await resp.json();
        if (resp.ok) {
            result.textContent = json.flag;
            result.classList.remove('hidden');
        } else {
            result.textContent = json.error || 'Vault locked.';
            result.style.borderColor = 'var(--red)';
            result.style.color = 'var(--red)';
            result.style.background = 'rgba(248,81,73,0.08)';
            result.classList.remove('hidden');
        }
    } catch (e) {
        result.textContent = 'Network error.';
        result.classList.remove('hidden');
    }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/auth/logout', { method: 'POST' });
    window.location.href = '/auth/login';
});

loadDashboard();
