"use client";

import React from "react";
import { Divider } from "primereact/divider";
import { Button } from "primereact/button";

export default function Footer() {
  const handleFacebookRedirect = () => {
    window.location.href = "https://www.facebook.com/pinkcarbonapp";
  };

  return (
    <footer className="surface-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <Divider />
      <div className="py-4 flex flex-col sm:flex-row gap-2 justify-between items-center text-center sm:text-left">
        {/* Left Section */}
        <div className="text-slate-300 text-sm">
          &copy; {new Date().getFullYear()} Pink Carbon Software Solutions, LLC.
          All Rights Reserved.
        </div>

        {/* Right Section */}
        <div className="flex gap-4">
          <Button
            icon="pi pi-envelope"
            rounded
            text
            size="large"
            onClick={() =>
              (window.location.href = "mailto:support@pinkcarbon.app")
            }
          />
          <Button
            icon="pi pi-facebook"
            rounded
            text
            size="large"
            onClick={handleFacebookRedirect}
          />
        </div>
      </div>
      </div>
    </footer>
  );
}
