# Moustafabzeih · Invoice Studio

A standalone invoice generator: edit sender/customer details, products, quantities, prices, payment and notes, preview an A4 invoice, then download a PDF. No invoice/order number is printed. Default sender: Wassef bzeih, +1 (780) 667-6607; editable in the form.

## GitHub Pages

Publish this directory as the root of a public repository. In Settings → Pages choose **Deploy from a branch**, **main**, **/(root)**, and Save. There is no build step. Keep index.html at the repository root and assets beside it. Upload the extracted files, not the ZIP archive.

The generator opens publicly without a ChatGPT login. Drafts and saved invoices remain in the current browser/device's localStorage; they are not uploaded to the repository and do not sync across devices. Download PDFs to keep separate copies. This is independent of hmastore.com and does not alter orders, stock, profit or payment status.

Currency selection labels amounts in EUR/USD and does not convert prices. The Paid stamp represents the manually entered received amount. PDF export captures complete A4 sheets as high-resolution images; the resulting PDF is rasterized rather than searchable text.

Third-party libraries are bundled locally: jsPDF 4.2.1 and html2canvas 1.4.1 (MIT). Their licenses and integrity/source metadata are in assets/vendor.
