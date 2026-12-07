(function () {
    // Captured now: document.currentScript is null once the script has finished running.
    const currentScript = document.currentScript;
    const init = () => {
    if (document.querySelector(".pink-carbon-widget")) return; // already loaded; don't add a second button
    const scriptTag = currentScript && currentScript.hasAttribute("data-pc-subdomain")
        ? currentScript
        : Array.from(document.getElementsByTagName("script")).find(script => script.hasAttribute("data-pc-subdomain"));
    const subdomain = scriptTag ? scriptTag.getAttribute("data-pc-subdomain") : null;
    // Talk to the same origin that served this script (so a local embed.js uses the
    // local API); fall back to production.
    let baseUrl = "https://pinkcarbon.app";
    try { if (scriptTag && scriptTag.src) baseUrl = new URL(scriptTag.src).origin; } catch (e) { /* keep default */ }
    const lastYear = new Date().getFullYear() - 1; // default: the most recent completed tax year
    const YEARS = [lastYear, lastYear - 1, lastYear - 2];

    const style = document.createElement("style");
    // Tokens mirror the app's dark theme (app/globals.css): slate-900 panel,
    // slate-100 text, pink-400 accent, pink-700 pill buttons.
    style.textContent = `
    .pink-carbon-widget {
        --pc-panel: #0f172a;
        --pc-inset: #020617;
        --pc-border: rgba(148, 163, 184, 0.2);
        --pc-text: #f1f5f9;
        --pc-muted: #94a3b8;
        --pc-accent: #f472b6;
        --pc-brand: #db2777;
        --pc-brand-hover: #be185d;
        --pc-error: #fca5a5;
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        font-size: 16px;
        line-height: 1.5;
        -webkit-font-smoothing: antialiased;
    }

    .pink-carbon-widget *,
    .pink-carbon-widget *::before,
    .pink-carbon-widget *::after {
        box-sizing: border-box;
        font-family: inherit;
    }

    .pink-carbon-widget .floating-button {
        position: fixed;
        bottom: 20px;
        right: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 60px;
        height: 60px;
        padding: 0;
        background-color: var(--pc-inset);
        border: 1px solid rgba(148, 163, 184, 0.35);
        border-radius: 9999px;
        cursor: pointer;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.35), 0 4px 6px -4px rgba(0, 0, 0, 0.35);
        z-index: 2147483000;
        transition: background-color 0.15s, border-color 0.15s, box-shadow 0.15s;
    }

    .pink-carbon-widget .floating-button:hover {
        background-color: var(--pc-panel);
        border-color: var(--pc-accent);
        box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.35), 0 8px 10px -6px rgba(0, 0, 0, 0.35);
    }

    .pink-carbon-widget .floating-button:focus-visible,
    .pink-carbon-widget .close-button:focus-visible,
    .pink-carbon-widget form button:focus-visible,
    .pink-carbon-widget a:focus-visible {
        outline: 2px solid var(--pc-accent);
        outline-offset: 2px;
    }

    .pink-carbon-widget .floating-button img {
        width: 55%;
        height: 55%;
        object-fit: contain;
        filter: brightness(0) invert(1);
    }

    .pink-carbon-widget .modal {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: var(--pc-panel);
        border: 1px solid var(--pc-border);
        border-radius: 16px;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6);
        padding: 26px 22px 18px;
        width: calc(100% - 32px);
        max-width: 540px;
        max-height: calc(100vh - 32px);
        overflow-y: auto;
        z-index: 2147483002;
        color: var(--pc-text);
        visibility: hidden;
        opacity: 0;
        transform: translate(-50%, calc(-50% + 12px)) scale(0.97);
        transition: opacity 0.2s ease, transform 0.2s ease, visibility 0s linear 0.2s;
    }

    .pink-carbon-widget .modal.open {
        visibility: visible;
        opacity: 1;
        transform: translate(-50%, -50%) scale(1);
        transition: opacity 0.2s ease, transform 0.2s ease, visibility 0s;
    }

    .pink-carbon-widget .modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.75);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        z-index: 2147483001;
        visibility: hidden;
        opacity: 0;
        transition: opacity 0.2s ease, visibility 0s linear 0.2s;
    }

    .pink-carbon-widget .modal-overlay.open {
        visibility: visible;
        opacity: 1;
        transition: opacity 0.2s ease, visibility 0s;
    }

    .pink-carbon-widget .modal h2 {
        margin: 0 24px 8px 0;
        font-size: 20px;
        font-weight: 700;
        line-height: 1.3;
        color: var(--pc-text);
    }

    .pink-carbon-widget .modal .intro {
        margin: 0 0 16px;
        font-size: 14px;
        color: var(--pc-muted);
    }

    .pink-carbon-widget .close-button {
        position: absolute;
        top: 12px;
        right: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        padding: 0;
        background: none;
        border: none;
        border-radius: 9999px;
        cursor: pointer;
        color: var(--pc-muted);
        transition: color 0.15s, background-color 0.15s;
    }

    .pink-carbon-widget .close-button:hover {
        color: var(--pc-text);
        background: rgba(148, 163, 184, 0.14);
    }

    .pink-carbon-widget form {
        display: flex;
        flex-wrap: wrap;
        flex-direction: row;
        align-items: stretch;
        gap: 8px;
        margin: 0 0 8px;
    }

    .pink-carbon-widget .pc-years {
        flex: 1 0 100%;
        display: flex;
        gap: 8px;
        margin: 0;
        padding: 0;
        border: 0;
        min-width: 0;
    }

    .pink-carbon-widget .pc-years legend {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
    }

    .pink-carbon-widget .pc-year {
        flex: 1 1 0;
        position: relative;
        display: block;
        cursor: pointer;
    }

    /* Reset the text-input styling that "form input" would otherwise apply. */
    .pink-carbon-widget .pc-year input {
        position: absolute;
        inset: 0;
        flex: none;
        width: 100%;
        height: 100%;
        margin: 0;
        padding: 0;
        opacity: 0;
        border: 0;
        background: none;
        box-shadow: none;
        cursor: pointer;
    }

    .pink-carbon-widget .pc-year span {
        display: block;
        padding: 8px 0;
        text-align: center;
        font-size: 14px;
        font-weight: 600;
        color: var(--pc-muted);
        background: var(--pc-inset);
        border: 1px solid var(--pc-border);
        border-radius: 9999px;
        transition: color 0.15s, border-color 0.15s, background-color 0.15s;
    }

    .pink-carbon-widget .pc-year:hover span {
        color: var(--pc-text);
    }

    .pink-carbon-widget .pc-year input:checked + span {
        color: var(--pc-text);
        border-color: #94a3b8;
        background: rgba(148, 163, 184, 0.16);
    }

    .pink-carbon-widget .pc-year input:focus-visible + span {
        outline: 2px solid var(--pc-accent);
        outline-offset: 2px;
    }

    .pink-carbon-widget form input {
        flex: 1 1 auto;
        min-width: 0;
        background: var(--pc-inset);
        color: var(--pc-text);
        border: 1px solid var(--pc-border);
        padding: 10px 14px;
        border-radius: 8px;
        font-size: 16px;
        outline: none;
        transition: border-color 0.15s, box-shadow 0.15s;
    }

    .pink-carbon-widget form input::placeholder {
        color: #64748b;
    }

    .pink-carbon-widget form input:focus {
        border-color: #94a3b8;
        box-shadow: 0 0 0 2px rgba(148, 163, 184, 0.35);
    }

    .pink-carbon-widget form button {
        flex: 0 0 auto;
        background: var(--pc-inset);
        color: var(--pc-accent);
        border: 2px solid var(--pc-accent);
        padding: 9px 20px;
        border-radius: 9999px;
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.25);
        transition: background-color 0.15s, border-color 0.15s;
    }

    .pink-carbon-widget form button:hover:not(:disabled) {
        background: rgba(244, 114, 182, 0.14);
        color: #f9a8d4;
        border-color: #f9a8d4;
    }

    .pink-carbon-widget form button:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }

    .pink-carbon-widget a {
        color: var(--pc-accent);
        text-decoration: none;
        font-weight: 600;
    }

    .pink-carbon-widget a:hover {
        text-decoration: underline;
        text-underline-offset: 4px;
    }

    .pink-carbon-widget #result {
        padding: 4px 0 0;
    }

    .pink-carbon-widget #result p {
        white-space: pre-line;
        margin: 12px 0 0;
        padding: 14px 16px;
        font-size: 15px;
        line-height: 1.5;
        text-align: left;
        color: var(--pc-text);
        background: var(--pc-inset);
        border: 1px solid var(--pc-border);
        border-left: 3px solid var(--pc-accent);
        border-radius: 10px;
        animation: pc-in 0.25s ease;
    }

    .pink-carbon-widget #result p.error {
        color: var(--pc-error);
        border-left-color: #f87171;
        background: rgba(248, 113, 113, 0.08);
    }

    @keyframes pc-in {
        from {
            opacity: 0;
            transform: translateY(6px);
        }
    }

    .pink-carbon-widget a.wordmark {
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.02em;
        text-decoration: none;
    }

    .pink-carbon-widget a.wordmark:hover {
        text-decoration: none;
    }

    .pink-carbon-widget .wordmark .pk {
        color: var(--pc-accent);
    }

    .pink-carbon-widget .wordmark .cb {
        color: #cbd5e1;
    }

    .pink-carbon-widget .pc-tracker {
        margin: 8px 0 0;
        text-align: center;
    }

    .pink-carbon-widget .pc-tracker > svg {
        width: 132px;
        height: 132px;
        margin-bottom: 4px;
        overflow: visible;
    }

    .pink-carbon-widget .pc-tagline {
        margin: 0 0 16px;
        font-size: 15px;
        font-weight: 600;
        color: var(--pc-text);
    }

    .pink-carbon-widget .pc-tracker .pc-layer {
        opacity: 0;
        transform: scale(0.6);
        transform-box: fill-box;
        transform-origin: center;
        transition: opacity 0.4s ease, transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .pink-carbon-widget .pc-tracker .pc-layer.on,
    .pink-carbon-widget .pc-tracker .pc-layer.on-always {
        opacity: 1;
        transform: scale(1);
    }

    .pink-carbon-widget .pc-tracker.done > svg {
        animation: pc-bounce 0.7s ease 0.3s 1;
    }

    @keyframes pc-bounce {
        30% { transform: translateY(-8px); }
        60% { transform: translateY(0); }
        80% { transform: translateY(-3px); }
    }

    .pink-carbon-widget .pc-steps {
        display: flex;
        justify-content: space-between;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .pink-carbon-widget .pc-steps li {
        position: relative;
        flex: 1 1 0;
        padding-top: 18px;
        font-size: 11px;
        line-height: 1.2;
        color: var(--pc-muted);
        text-align: center;
    }

    .pink-carbon-widget .pc-steps li::before {
        content: "";
        position: absolute;
        top: 0;
        left: 50%;
        width: 12px;
        height: 12px;
        margin-left: -6px;
        border-radius: 50%;
        background: var(--pc-inset);
        border: 2px solid rgba(148, 163, 184, 0.35);
        z-index: 1;
    }

    .pink-carbon-widget .pc-steps li::after {
        content: "";
        position: absolute;
        top: 5px;
        left: -50%;
        width: 100%;
        height: 2px;
        background: rgba(148, 163, 184, 0.25);
    }

    .pink-carbon-widget .pc-steps li:first-child::after {
        display: none;
    }

    .pink-carbon-widget .pc-steps li.reached {
        color: var(--pc-text);
    }

    .pink-carbon-widget .pc-steps li.reached::before {
        background: var(--pc-accent);
        border-color: var(--pc-accent);
    }

    .pink-carbon-widget .pc-steps li.reached::after {
        background: var(--pc-accent);
    }

    .pink-carbon-widget .pc-steps li.current {
        font-weight: 700;
    }

    .pink-carbon-widget .pc-steps li.current::before {
        animation: pc-ring 1.6s ease-out infinite;
    }

    .pink-carbon-widget .pc-tracker.paused .pc-steps li.current::before {
        background: var(--pc-inset);
        animation: none;
    }

    @keyframes pc-ring {
        0% { box-shadow: 0 0 0 0 rgba(244, 114, 182, 0.7); }
        100% { box-shadow: 0 0 0 9px rgba(244, 114, 182, 0); }
    }

    .pink-carbon-widget .pc-tracker.attention .pc-attn.on {
        animation: pc-wiggle 2s ease-in-out 1s infinite;
    }

    .pink-carbon-widget .pc-tracker.paused.attention .pc-steps li.current {
        color: #fcd34d;
    }

    .pink-carbon-widget .pc-tracker.paused.attention .pc-steps li.current::before {
        background: #f59e0b;
        border-color: #f59e0b;
        animation: pc-ring-amber 1.4s ease-out infinite;
    }

    .pink-carbon-widget #result p.attn {
        border-left-color: #f59e0b;
    }

    @keyframes pc-ring-amber {
        0% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.75); }
        100% { box-shadow: 0 0 0 9px rgba(245, 158, 11, 0); }
    }

    @keyframes pc-wiggle {
        0%, 70%, 100% { transform: rotate(0); }
        76% { transform: rotate(-12deg); }
        82% { transform: rotate(10deg); }
        88% { transform: rotate(-6deg); }
        94% { transform: rotate(3deg); }
    }

    .pink-carbon-widget .pc-queue {
        margin: 20px 0 0;
        padding: 12px 14px 14px;
        text-align: center;
        background: var(--pc-inset);
        border: 1px solid var(--pc-border);
        border-radius: 12px;
    }

    .pink-carbon-widget .pc-queue-num {
        font-size: 34px;
        font-weight: 800;
        line-height: 1.1;
        color: var(--pc-text);
    }

    .pink-carbon-widget .pc-queue-num.pc-queue-next {
        font-size: 22px;
    }

    .pink-carbon-widget .pc-queue-label {
        margin-top: 2px;
        font-size: 13px;
        color: var(--pc-muted);
    }

    .pink-carbon-widget .pc-queue-dots {
        display: flex;
        flex-wrap: nowrap;
        justify-content: center;
        align-items: flex-start;
        gap: 6px;
        margin-top: 12px;
    }

    /* Every item has a fixed-height icon slot so dots, "...", the person and the
       desk all sit on one centre line; labels hang below on a shared baseline. */
    .pink-carbon-widget .pc-queue-dots .ico {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 34px;
    }

    .pink-carbon-widget .pc-queue-dots .ico i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: rgba(148, 163, 184, 0.45);
    }

    .pink-carbon-widget .pc-queue-dots .ico b {
        font-size: 14px;
        font-weight: 600;
        line-height: 1;
        padding-bottom: 5px;
        color: var(--pc-muted);
    }

    .pink-carbon-widget .pc-queue-dots .me,
    .pink-carbon-widget .pc-queue-dots .front {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
    }

    .pink-carbon-widget .pc-queue-dots .me {
        margin-right: 6px;
    }

    .pink-carbon-widget .pc-queue-dots .me .ico i {
        width: 14px;
        height: 14px;
        background: var(--pc-accent);
        box-shadow: 0 0 0 3px rgba(244, 114, 182, 0.25);
    }

    .pink-carbon-widget .pc-queue-dots .front {
        color: var(--pc-muted);
        margin-left: 4px;
    }

    .pink-carbon-widget .pc-queue-dots .front svg {
        display: block;
    }

    .pink-carbon-widget .pc-queue-dots em {
        font-style: normal;
        font-size: 11px;
        font-weight: 700;
        line-height: 1.2;
        color: var(--pc-muted);
    }

    .pink-carbon-widget .pc-queue-dots .me em {
        color: var(--pc-accent);
    }

    .pink-carbon-widget .powered-by {
        margin: 8px 0 0;
        padding-top: 12px;
        border-top: 1px solid var(--pc-border);
        font-size: 12px;
        color: var(--pc-muted);
        text-align: left;
    }

    .pink-carbon-widget #loading {
        display: none;
        margin: 8px auto;
        width: 20px;
        height: 20px;
        border: 3px solid rgba(148, 163, 184, 0.25);
        border-top-color: var(--pc-accent);
        border-radius: 50%;
        animation: pc-spin 1s linear infinite;
    }

    @keyframes pc-spin {
        to {
            transform: rotate(360deg);
        }
    }

    @media (max-width: 380px) {
        .pink-carbon-widget form {
            flex-direction: column;
        }
        .pink-carbon-widget .pc-years {
            flex: 0 0 auto;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .pink-carbon-widget #loading {
            animation-duration: 3s;
        }
        .pink-carbon-widget .pc-tracker .pc-layer,
        .pink-carbon-widget .pc-tracker > svg,
        .pink-carbon-widget .pc-steps li.current::before,
        .pink-carbon-widget .pc-tracker.paused.attention .pc-steps li.current::before,
        .pink-carbon-widget .pc-tracker.attention .pc-attn.on {
            transition: none;
            animation: none;
        }
        .pink-carbon-widget .modal,
        .pink-carbon-widget .modal-overlay,
        .pink-carbon-widget #result p {
            transition: none;
            animation: none;
        }
    }
    `;
    document.head.appendChild(style);

    const widgetWrapper = document.createElement("div");
    widgetWrapper.className = "pink-carbon-widget";
    document.body.appendChild(widgetWrapper);

    const button = document.createElement("button");
    button.className = "floating-button";
    button.type = "button";
    button.setAttribute("aria-label", "Check tax return status");
    const widgetImg = document.createElement("img");
    widgetImg.src = baseUrl + "/assets/widget/widget-icon.png";
    widgetImg.alt = "";
    button.appendChild(widgetImg);
    widgetWrapper.appendChild(button);

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    const modal = document.createElement("div");
    modal.className = "modal";

    const closeButton = document.createElement("button");
    closeButton.className = "close-button";
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", "Close");
    closeButton.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';

    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "pc-widget-title");

    modal.innerHTML = `
        <div>
            <h2 id="pc-widget-title">Check Your Tax Return Status</h2>
            <p class="intro">Enter the unique identifier provided to you by your tax representative.</p>
            <form id="statusForm">
                <fieldset class="pc-years">
                    <legend>Tax year</legend>
                    ${YEARS.map((y, i) => `<label class="pc-year"><input type="radio" name="pcYear" value="${y}"${i === 0 ? " checked" : ""}><span>${y}</span></label>`).join("")}
                </fieldset>
                <label for="uniqueIdentifier" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">Unique Identifier</label>
                <input
                    type="text"
                    id="uniqueIdentifier"
                    name="uniqueIdentifier"
                    placeholder="ex: ABC1234"
                    autocomplete="off"
                    required
                />
                <button type="submit">Check</button>
            </form>
            <div id="result" aria-live="polite">
                <div id="loading"></div>
            </div>
            <p class="powered-by">
                Powered by <a class="wordmark" href="https://pinkcarbon.app" target="_blank" rel="noopener" aria-label="Pink Carbon"><span class="pk">PINK</span><span class="cb">CARBON</span></a>
            </p>
        </div>
    `;
    modal.prepend(closeButton);

    widgetWrapper.appendChild(overlay);
    widgetWrapper.appendChild(modal);

    const openModal = () => {
      modal.classList.add("open");
      overlay.classList.add("open");
      setTimeout(() => modal.querySelector("#uniqueIdentifier").focus(), 50);
    };
    const closeModal = () => {
      modal.classList.remove("open");
      overlay.classList.remove("open");
      button.focus();
    };

    button.addEventListener("click", openModal);
    closeButton.addEventListener("click", closeModal);
    overlay.addEventListener("click", closeModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open")) closeModal();
    });

    const form = modal.querySelector("#statusForm");
    const resultDiv = modal.querySelector("#result");
    const submitButton = modal.querySelector('button[type="submit"]');
    const loadingSpinner = modal.querySelector('#loading');
    const selectedYear = () => form.querySelector('input[name="pcYear"]:checked').value;
    // A result for one year shouldn't linger after switching to another.
    form.querySelectorAll('input[name="pcYear"]').forEach((r) => r.addEventListener("change", () => {
        resultDiv.querySelectorAll("p, .pc-tracker").forEach((el) => el.remove());
    }));

    // ---- Progress tracker -------------------------------------------------
    // The API returns the customer-facing status as text, so the stage is
    // inferred from keywords. Unrecognized statuses just show the text card.
    const STEPS = ["Received", "Preparing", "Reviewing", "Ready", "Done"];

    function stageFor(text) {
        const t = String(text).toLowerCase();
        if (/await|waiting|missing|need/.test(t)) return { stage: 2, paused: true, attention: true };
        if (/extend/.test(t)) return { stage: 2, paused: true };
        if (/complet|done|filed|accepted/.test(t)) return { stage: 5 };
        if (/mail/.test(t)) return { stage: 4, paused: true, attention: true, mailbox: true };
        if (/packag|ready|ship/.test(t)) return { stage: 4 };
        if (/review/.test(t)) return { stage: 3 };
        if (/prepar|progress|working/.test(t)) return { stage: 2 };
        if (/receiv/.test(t)) return { stage: 1 };
        return null;
    }

    // Exact placement from statuses.sort_order (gaps of 10; see the sort_order
    // migration). Anything unrecognized falls back to matching the status text.
    function stageFromSortOrder(order, text) {
        const n = Number(order);
        if (order === null || order === undefined || !Number.isFinite(n) || n >= 1000) return stageFor(text);
        if (n <= 10) return { stage: 1 };
        if (n <= 20) return { stage: 2 };
        if (n <= 30) return { stage: 2, paused: true, attention: true };
        if (n <= 40) return { stage: 3 };
        if (n <= 50) return { stage: 2, paused: true };
        if (n <= 60) return { stage: 4 };
        if (n <= 70) return { stage: 4, paused: true, attention: true, mailbox: true };
        return { stage: 5 };
    }

    // "Mailed for review": a mailbox with the flag up replaces the document.
    const MAILBOX_SVG = `
        <svg viewBox="0 0 120 120" aria-hidden="true">
            <g class="pc-layer on-always">
                <ellipse cx="60" cy="112" rx="26" ry="4" fill="#000" fill-opacity="0.25"/>
                <rect x="55" y="72" width="10" height="40" rx="2" fill="#8a5a2b"/>
                <rect x="40" y="24" width="38" height="34" rx="3" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2" transform="rotate(-6 59 41)"/>
                <path d="M46 34h22M46 41h16" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" transform="rotate(-6 59 41)"/>
                <path d="M20 76V55a19 19 0 0 1 19-19h42a19 19 0 0 1 19 19v21z" fill="#475569" stroke="#94a3b8" stroke-width="2.5" stroke-linejoin="round"/>
                <rect x="28" y="62" width="64" height="6" rx="3" fill="#334155"/>
                <rect x="86" y="46" width="12" height="6" rx="3" fill="#94a3b8"/>
            </g>
            <g class="pc-layer pc-attn" data-s="99">
                <rect x="104" y="18" width="5" height="40" rx="2" fill="#94a3b8"/>
                <path d="M109 18h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-13z" fill="#f59e0b" stroke="#0f172a" stroke-width="2"/>
            </g>
        </svg>`;

    const DOC_SVG = `
        <svg viewBox="0 0 120 120" aria-hidden="true">
            <g class="pc-layer on-always"><path d="M28 8h46l22 22v78a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/>
                <path d="M74 8v18a4 4 0 0 0 4 4h18" fill="#cbd5e1" stroke="#94a3b8" stroke-width="2" stroke-linejoin="round"/>
                <rect x="34" y="18" width="26" height="6" rx="3" fill="#f472b6"/></g>
            <g class="pc-layer" data-s="2" fill="#94a3b8">
                <rect x="34" y="40" width="52" height="5" rx="2.5"/><rect x="34" y="52" width="44" height="5" rx="2.5"/><rect x="34" y="64" width="50" height="5" rx="2.5"/>
            </g>
            <g class="pc-layer" data-s="3" data-only="3">
                <rect x="34" y="52" width="44" height="5" rx="2.5" fill="#f472b6" fill-opacity="0.45"/>
                <circle cx="82" cy="78" r="12" fill="#e0f2fe" fill-opacity="0.55" stroke="#475569" stroke-width="3.5"/>
                <path d="M91 87l12 12" stroke="#475569" stroke-width="5" stroke-linecap="round"/>
            </g>
            <g class="pc-layer" data-s="4">
                <path d="M34 94h38" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"/>
                <path d="M34 84l6 6m0-6l-6 6" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
            </g>
            <g class="pc-layer" data-s="5">
                <path d="M36 92c6-8 9 4 14-2s7-2 12-6" fill="none" stroke="#db2777" stroke-width="2.5" stroke-linecap="round"/>
            </g>
            <g class="pc-layer pc-attn" data-s="99"><circle cx="98" cy="102" r="15" fill="#f59e0b" stroke="#0f172a" stroke-width="3"/>
                <path d="M98 94v9" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/><circle cx="98" cy="109" r="2.2" fill="#0f172a"/></g>
            <g class="pc-layer" data-s="5"><circle cx="98" cy="102" r="15" fill="#16a34a" stroke="#0f172a" stroke-width="3"/>
                <path d="M91 102l5 5 10-11" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>
        </svg>`;

    // Received only: how many returns are ahead of this one in the queue.
    function queueHtml(info) {
        if (!Number.isInteger(info.ahead)) return "";
        const n = info.ahead;
        // Left to right: you at the back, the front of the line on the right.
        // Long queues collapse the middle into an ellipsis.
        const shown = Math.min(n, 8);
        const youHtml = '<span class="me"><span class="ico"><i></i></span><em>You</em></span>';
        const deskSvg = '<svg width="38" height="30" viewBox="0 0 38 30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="19" cy="7.5" r="4.3"/><path d="M10 23v-4.5a9 6.5 0 0 1 18 0V23"/><rect x="13" y="15.5" width="12" height="7.5" rx="1.3" style="fill:var(--pc-inset)"/><circle cx="19" cy="19.2" r="1.3" fill="#f472b6" stroke="none"/><path d="M2 23h34M5.5 23v5.5M32.5 23v5.5"/></svg>';
        const frontHtml = '<span class="front"><span class="ico">' + deskSvg + '</span><em>Preparing</em></span>';
        const dots = youHtml + (n > shown ? '<span class="ico"><b>&hellip;</b></span>' : "") + '<span class="ico"><i></i></span>'.repeat(n === 0 ? 0 : shown) + frontHtml;
        const head = n === 0
            ? `<div class="pc-queue-num pc-queue-next">You're next!</div>`
            : `<div class="pc-queue-num">${n}</div><div class="pc-queue-label">${n === 1 ? "return" : "returns"} ahead of yours</div>`;
        return `<div class="pc-queue">${head}<div class="pc-queue-dots" aria-hidden="true">${dots}</div></div>`;
    }

    function buildTracker(info, tagline) {
        const wrap = document.createElement("div");
        wrap.className = "pc-tracker" + (info.paused ? " paused" : "") + (info.stage === 5 ? " done" : "") + (info.attention ? " attention" : "");
        wrap.innerHTML =
            (info.mailbox ? MAILBOX_SVG : DOC_SVG) +
            `<div class="pc-tagline"></div>` +
            `<ol class="pc-steps">` +
            STEPS.map((label, i) => {
                const n = i + 1;
                const cls = n <= info.stage ? (n === info.stage ? "reached current" : "reached") : "";
                return `<li class="${cls}">${label}</li>`;
            }).join("") +
            `</ol>` +
            queueHtml(info);
        const tagEl = wrap.querySelector(".pc-tagline");
        if (tagline) tagEl.textContent = tagline;
        else tagEl.remove();
        const layers = wrap.querySelectorAll(".pc-layer");
        layers.forEach((el) => {
            // Layers build up one stage at a time.
            const s = Number(el.getAttribute("data-s")) || 1;
            // Some layers belong to one stage only (e.g. the magnifier while reviewing).
            const only = el.getAttribute("data-only");
            if (only && Number(only) !== info.stage) return;
            if (info.attention && el.classList.contains("pc-attn")) {
                el.style.transitionDelay = "0.5s";
                requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
            } else if (s <= info.stage) {
                el.style.transitionDelay = `${(s - 1) * 0.18}s`;
                requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
            }
        });
        return wrap;
    }

    function appendResult(text, isError, attention) {
        const p = document.createElement("p");
        if (isError) p.className = "error";
        else if (attention) p.className = "attn";
        p.textContent = text;
        resultDiv.appendChild(p);
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const uniqueIdentifier = form.querySelector("#uniqueIdentifier").value;
    
        loadingSpinner.style.display = 'block';
        resultDiv.querySelectorAll('p, .pc-tracker').forEach((el) => el.remove());
        submitButton.disabled = true;
    
        try {    
            const response = await fetch(
                `${baseUrl}/api/v1/get_status_by_identifier?subdomain=${encodeURIComponent(subdomain)}&return_year=${encodeURIComponent(selectedYear())}&identifier=${encodeURIComponent(uniqueIdentifier)}&format=json`,
                {
                    method: "GET",
                }
            );
    
            const raw = await response.text();
            let body = null;
            try { body = JSON.parse(raw); } catch (e) { /* non-JSON error body */ }

            loadingSpinner.style.display = 'none';
            if (response.ok) {
                // New API: { status, sort_order }. Older API: a bare JSON string.
                const textData = String(body && typeof body === "object" ? body.status ?? "" : typeof body === "string" ? body : raw);
                const info = stageFromSortOrder(body && body.sort_order, textData);
                if (info && info.stage === 1 && body && Number.isInteger(body.returns_ahead)) info.ahead = body.returns_ahead;
                // The queue card already shows "N ahead of you", so drop that sentence from the text.
                const message = info && Number.isInteger(info.ahead)
                    ? textData.replace(/\s*There (?:are|is) currently \d+ (?:people|persons?|returns?|clients?) ahead of you in the queue\.?/i, "").trim() || textData
                    : textData;
                if (info) {
                    // The first line goes under the illustration; anything after a line break is the
                    // secondary message in the card.
                    const lines = message.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                    const tagline = lines.length ? lines[0] : message;
                    const rest = lines.slice(1).join("\n");
                    resultDiv.appendChild(buildTracker(info, tagline));
                    if (rest) appendResult(rest, false, info.attention);
                } else {
                    appendResult(message, false, false);
                }
            } else {
                appendResult(`Error: ${(body && body.error) || raw}`, true);
            }
        } catch (error) {
            loadingSpinner.style.display = 'none'; 
            appendResult(`Unexpected error: ${error.message || "Unknown error"}`, true);
        } finally {
            setTimeout(() => {
                submitButton.disabled = false;
            }, 2000);
        }
    });
    
  };
  // Works whether the script runs before the page has finished loading or after (async, injected).
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();