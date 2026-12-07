"use client";

import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";

// Customers' sites always load the widget from production, wherever this page is viewed.
const WIDGET_ORIGIN = "https://pinkcarbon.app";

const PLATFORMS: { name: string; steps: string }[] = [
  {
    name: "Squarespace",
    steps: "Settings → Advanced → Code Injection → Footer. Paste the code there. (Requires a Business plan or higher.)",
  },
  {
    name: "WordPress",
    steps:
      "Use a header/footer scripts plugin (such as WPCode) and paste the code in the Footer box, or add it to your theme's footer.php just before </body>.",
  },
  { name: "Wix", steps: "Settings → Custom Code → Add Custom Code. Paste it, set Place Code in to Body – end, and apply to All pages." },
  { name: "Webflow", steps: "Site settings → Custom code → Footer code. Paste it there and publish." },
  { name: "Shopify", steps: "Online Store → Themes → Edit code → theme.liquid. Paste it just before </body>." },
  { name: "Something else", steps: "Paste it just before the closing </body> tag of your page template, or ask whoever manages your website to do it." },
];

export default function WidgetInstructions({ subdomain }: { subdomain: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const snippet = `<script src="${WIDGET_ORIGIN}/embed.js" data-pc-subdomain="${subdomain}"></script>`;

  const copy = async () => {
    setFailed(false);
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFailed(true);
    }
  };

  if (!subdomain) {
    return (
      <div className="app-card px-6 py-6">
        <p className="m-0 text-sm text-app-text">
          This account doesn&rsquo;t have a subdomain yet, so there&rsquo;s no widget code to show. Contact support to have
          one set up.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <section className="app-card overflow-hidden">
        <div className="border-b border-app-border px-6 py-4">
          <h2 className="m-0 text-base font-semibold text-app-text">1. Copy your code</h2>
        </div>
        <div className="grid gap-3 px-6 py-6">
          <p className="m-0 text-sm text-app-muted">
            This one line is all you need. It&rsquo;s already set up for your account (<strong className="text-app-text">{subdomain}</strong>).
          </p>
          <pre
            className="m-0 overflow-x-auto rounded-lg border border-app-border bg-app-inset p-4 text-sm text-app-text"
            tabIndex={0}
            aria-label="Widget code"
          >
            <code>{snippet}</code>
          </pre>
          <div className="flex items-center gap-3">
            <button type="button" onClick={copy} className={buttonVariants({ variant: "brand", size: "default" })}>
              <i className={`pi ${copied ? "pi-check" : "pi-copy"} mr-2`} aria-hidden="true" />
              {copied ? "Copied" : "Copy code"}
            </button>
            <span role="status" className={`text-sm ${failed ? "text-red-500" : "text-app-muted"}`}>
              {failed ? "Couldn’t copy automatically. Select the code above and copy it." : ""}
            </span>
          </div>
        </div>
      </section>

      <section className="app-card overflow-hidden">
        <div className="border-b border-app-border px-6 py-4">
          <h2 className="m-0 text-base font-semibold text-app-text">2. Add it to your website</h2>
        </div>
        <div className="grid gap-4 px-6 py-6 text-sm text-app-muted">
          <p className="m-0">
            Paste the code <strong className="text-app-text">just before the closing {"</body>"} tag</strong>, at the very
            bottom of your page.
          </p>
          <ul className="m-0 grid list-disc gap-1 pl-5">
            <li>
              To show the button on <strong className="text-app-text">every page</strong>, add it once in your site-wide
              footer or template (most website builders have a &ldquo;footer code&rdquo; or &ldquo;custom code&rdquo; box
              for this).
            </li>
            <li>
              To show it on <strong className="text-app-text">only one page</strong>, such as a &ldquo;Check your
              status&rdquo; page, add it to just that page.
            </li>
            <li>Add it once. Pasting it twice shows two buttons.</li>
          </ul>

          <div className="grid gap-2">
            <h3 className="m-0 text-sm font-semibold text-app-text">Where to paste it on common website builders</h3>
            {PLATFORMS.map((p) => (
              <details key={p.name} className="rounded-lg border border-app-border bg-app-inset px-4 py-3">
                <summary className="cursor-pointer text-sm font-medium text-app-text">{p.name}</summary>
                <p className="mb-0 mt-2 text-sm text-app-muted">{p.steps}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="app-card overflow-hidden">
        <div className="border-b border-app-border px-6 py-4">
          <h2 className="m-0 text-base font-semibold text-app-text">3. Check that it works</h2>
        </div>
        <div className="px-6 py-6 text-sm text-app-muted">
          <p className="m-0">
            Reload your website. A round navy button appears in the <strong className="text-app-text">bottom-right corner</strong>.
            Click it, choose a tax year, and enter an identifier from your workqueue to see what your clients will see. The
            status wording comes from <strong className="text-app-text">Settings → Statuses</strong>, so you can change it
            there any time and the widget updates automatically.
          </p>
        </div>
      </section>
    </div>
  );
}
