export const metadata = {
  title: "Agentic Image Chat",
  description: "Chat with an AI image to make live changes"
};

import "./globals.css";
import React from "react";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="container">
          <header className="header">
            <h1>Agentic Image Chat</h1>
          </header>
          <main>{children}</main>
          <footer className="footer">
            <span>Built for live image iteration</span>
          </footer>
        </div>
      </body>
    </html>
  );
}

