function initAuthForm(formId, endpoint) {
    const form = document.getElementById(formId);
    const errorMsg = document.getElementById('error-msg');

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        errorMsg.classList.add('hidden');

        const data = Object.fromEntries(new FormData(form));
        try {
            const resp = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const json = await resp.json();
            if (!resp.ok) {
                errorMsg.textContent = json.error || 'An error occurred.';
                errorMsg.classList.remove('hidden');
                return;
            }
            window.location.href = json.redirect || '/dashboard';
        } catch (err) {
            errorMsg.textContent = 'Network error. Please try again.';
            errorMsg.classList.remove('hidden');
        }
    });
}
