type Info = { title: string; intro: string; sections: [string, string][] };
export const siteInfo: Record<string, Info> = {
  about: {
    title: "About UTLIO",
    intro:
      "A private workspace for documents, images and everyday calculations.",
    sections: [
      [
        "Work with a document",
        "Use PDF tools for a specific conversion, extraction or inspection. Open the PDF Workspace when you want to merge files, move pages, rotate, crop or split a document. Review the page order and export preview before saving.",
      ],
      [
        "Work with an image",
        "Image Studio combines a batch tray, a zoomable preview and export settings with background removal, portrait editing and layered design. Applying a creative edit adds a new image to the tray. Download a layered project when you want to keep editing it later.",
      ],
      [
        "Find your tools",
        "Browse the directory by category, use the search button, or press Ctrl+K on Windows and Command+K on macOS. Bookmark a tool to keep it in My toolkit.",
      ],
      [
        "Built for this device",
        "UTLIO runs its processing engines in the browser. Device settings control the theme, motion, local history and offline cache. Different browser profiles have separate preferences.",
      ],
    ],
  },
  privacy: {
    title: "Privacy policy",
    intro:
      "Your documents, photos and tool inputs are processed in your browser.",
    sections: [
      [
        "Files and results",
        "Opening a local file gives the selected tool access to it for the current session. UTLIO keeps working copies in memory. Downloads and project files are saved wherever you choose in your browser.",
      ],
      [
        "Requests to load the application",
        "The host receives ordinary requests for pages, fonts, scripts and processing assets. Optional detailed background detection can request model weights from an external model host. That request exposes ordinary connection information to the host. Image pixels stay on your device.",
      ],
      [
        "Preferences and history",
        "UTLIO can store saved tool IDs, collection names, recent tool IDs and daily visit counts in your browser. Device settings lets you turn off future history recording or clear past activity separately.",
      ],
      [
        "Optional services",
        "If an installation configures analytics or advertising, its consent controls govern when those scripts load. You can review the current configuration under Cookies and privacy in Device settings.",
      ],
    ],
  },
  cookies: {
    title: "Cookies and browser storage",
    intro: "Manage what UTLIO remembers between visits on this computer.",
    sections: [
      [
        "Preferences and consent",
        "UTLIO uses localStorage for settings, including theme, motion, history preferences and optional service consent. A saved preference applies to the browser profile and site address where you made it.",
      ],
      [
        "IndexedDB and cached files",
        "IndexedDB holds tool activity counts. Cache Storage can hold the application shell, visited routes, downloaded local processing engines and model weights. Cached application files help previously visited tools reopen offline.",
      ],
      [
        "Optional cookies",
        "An operator may enable analytics or advertising. When configured, UTLIO asks before loading these optional scripts. Choosing Decline keeps them from loading on subsequent visits. Browser site-data controls manage any existing provider cookies.",
      ],
      [
        "Clear selected data",
        "Use Device settings to clear tool history, app cache or cached models individually. Browser settings can remove all data for the site. Clear-site-data actions also remove saved preferences and collections. Files you downloaded are managed separately by your device.",
      ],
    ],
  },
  terms: {
    title: "Terms of use",
    intro:
      "Review your inputs and exported results before using them in a production workflow.",
    sections: [
      [
        "Your files",
        "Use documents and media you are authorized to process. Keep the original file when making changes. The browser creates a new export and relies on your browser’s download settings to save it.",
      ],
      [
        "Format fidelity",
        "Document conversion, OCR, colour management, model outputs and browser codecs have format-specific limits. Compare the output preview with the original and check important text, pages, appearance and dimensions.",
      ],
      [
        "Technical reports",
        "Inspector results describe the document features a particular tool can read. Formal accessibility certification, long-term archival validation and signature trust decisions require the appropriate standards and verification process.",
      ],
      [
        "Local availability",
        "Browser version, available memory, free storage and installed codecs can affect supported operations. Large jobs may need a smaller input or a desktop browser.",
      ],
    ],
  },
  contact: {
    title: "Contact and support",
    intro:
      "Give the operator of this UTLIO installation enough detail to reproduce an issue.",
    sections: [
      [
        "Describe the task",
        "Include the tool name, steps taken, expected output and what happened. For a visual issue, include the viewport size, theme and whether fullscreen was active.",
      ],
      [
        "Include technical details",
        "Include your browser version, operating system and approximate file size. For PDF or image issues, mention the file format, page count or image dimensions and the export options you used.",
      ],
      [
        "Share an example safely",
        "Use a small sample that reproduces the issue and that you can share. Remove names, financial information and other sensitive content. Send the report through the support channel supplied by your installation operator.",
      ],
    ],
  },
};
