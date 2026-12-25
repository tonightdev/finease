import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FinEase",
    short_name: "FinEase",
    description:
      "See what you own, what you owe and where your money is going.",
    start_url: "/dashboard",
    id: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    orientation: "portrait",
    icons: [
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Monthly update",
        short_name: "Monthly update",
        description: "Update your bank and cash balances",
        url: "/dashboard?action=wealth-pulse",
        icons: [
          {
            src: "/icon-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      {
        name: "Portfolio",
        short_name: "Portfolio",
        description: "Investments, property and loans",
        url: "/portfolio",
        icons: [
          {
            src: "/icon-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      {
        name: "Expiries",
        short_name: "Expiries",
        description: "What needs renewing",
        url: "/plans?tab=Expiries",
        icons: [
          {
            src: "/icon-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
      {
        name: "Passwords",
        short_name: "Passwords",
        description: "Your saved logins",
        url: "/settings?tab=vault",
        icons: [
          {
            src: "/icon-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
        ],
      },
    ],
  };
}
