(async function () {
    document.addEventListener("DOMContentLoaded", () => {
    const scriptTag = Array.from(document.getElementsByTagName("script")).find(script => script.hasAttribute("data-pc-subdomain"));
    const subdomain = scriptTag ? scriptTag.getAttribute("data-pc-subdomain") : null;
    const lastYear = new Date().getFullYear() - 1;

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
        --pc-brand: #be185d;
        --pc-brand-hover: #9d174d;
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
        background-color: var(--pc-brand);
        border: 1px solid var(--pc-brand);
        border-radius: 9999px;
        cursor: pointer;
        box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3), 0 4px 6px -4px rgba(0, 0, 0, 0.3);
        z-index: 2147483000;
        transition: background-color 0.15s, border-color 0.15s, box-shadow 0.15s;
    }

    .pink-carbon-widget .floating-button:hover {
        background-color: var(--pc-brand-hover);
        border-color: var(--pc-brand-hover);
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
        padding: 28px 24px 20px;
        width: calc(100% - 32px);
        max-width: 450px;
        max-height: calc(100vh - 32px);
        overflow-y: auto;
        z-index: 2147483002;
        display: none;
        color: var(--pc-text);
    }

    .pink-carbon-widget .modal.open {
        display: block;
    }

    .pink-carbon-widget .modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.75);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        z-index: 2147483001;
        display: none;
    }

    .pink-carbon-widget .modal-overlay.open {
        display: block;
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
        flex-direction: row;
        align-items: stretch;
        gap: 8px;
        margin: 0 0 8px;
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
        border-color: #ec4899;
        box-shadow: 0 0 0 2px rgba(236, 72, 153, 0.5);
    }

    .pink-carbon-widget form button {
        flex: 0 0 auto;
        background: var(--pc-brand);
        color: #ffffff;
        border: 1px solid var(--pc-brand);
        padding: 10px 20px;
        border-radius: 9999px;
        cursor: pointer;
        font-size: 14px;
        font-weight: 600;
        box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.25);
        transition: background-color 0.15s, border-color 0.15s;
    }

    .pink-carbon-widget form button:hover:not(:disabled) {
        background: var(--pc-brand-hover);
        border-color: var(--pc-brand-hover);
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
        min-height: 40px;
        padding: 8px 0;
    }

    .pink-carbon-widget #result p {
        margin: 0;
        font-size: 16px;
        line-height: 1.5;
        text-align: center;
        color: var(--pc-text);
    }

    .pink-carbon-widget #result p.error {
        color: var(--pc-error);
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
    }

    @media (prefers-reduced-motion: reduce) {
        .pink-carbon-widget #loading {
            animation-duration: 3s;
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
    widgetImg.src = "https://pinkcarbon.app/assets/widget/widget-icon.png";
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
            <h2 id="pc-widget-title">Check Your ${lastYear} Tax Return Status</h2>
            <p class="intro">Enter the unique identifier provided to you by your tax representative.</p>
            <form id="statusForm">
                <label for="uniqueIdentifier" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">Unique Identifier</label>
                <input
                    type="text"
                    id="uniqueIdentifier"
                    name="uniqueIdentifier"
                    placeholder="ex: ABC1234"
                    autocomplete="off"
                    required
                />
                <button type="submit">Submit</button>
            </form>
            <div id="result" aria-live="polite">
                <div id="loading"></div>
            </div>
            <p class="powered-by">
                Powered by <a href="https://pinkcarbon.app" target="_blank" rel="noopener">Pink Carbon</a>
            </p>
        </div>
    `;
    modal.prepend(closeButton);

    widgetWrapper.appendChild(overlay);
    widgetWrapper.appendChild(modal);

    button.addEventListener("click", () => {
      modal.classList.add("open");
      overlay.classList.add("open");
    });

    closeButton.addEventListener("click", () => {
      modal.classList.remove("open");
      overlay.classList.remove("open");
    });

    overlay.addEventListener("click", () => {
      modal.classList.remove("open");
      overlay.classList.remove("open");
    });

    const form = modal.querySelector("#statusForm");
    const resultDiv = modal.querySelector("#result");
    const submitButton = modal.querySelector('button[type="submit"]');
    const loadingSpinner = modal.querySelector('#loading');

    function appendResult(text, isError) {
        const p = document.createElement("p");
        if (isError) p.className = "error";
        p.textContent = text;
        resultDiv.appendChild(p);
    }

    form.addEventListener("submit", async function (event) {
        event.preventDefault();
        const uniqueIdentifier = form.querySelector("#uniqueIdentifier").value;
    
        loadingSpinner.style.display = 'block';
        resultDiv.querySelectorAll('p').forEach((p) => p.remove());
        submitButton.disabled = true;
    
        try {    
            const response = await fetch(
                `https://pinkcarbon.app/api/v1/get_status_by_identifier?subdomain=${encodeURIComponent(subdomain)}&return_year=${lastYear}&identifier=${encodeURIComponent(uniqueIdentifier)}`,
                {
                    method: "GET",
                }
            );
    
            let textData = await response.text();
            textData = textData.replace(/^"(.*)"$/, "$1"); // Remove wrapping quotes
    
            loadingSpinner.style.display = 'none';
            if (response.ok) {
                appendResult(textData, false);
            } else {
                appendResult(`Error: ${textData}`, true);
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
    
  });
})();