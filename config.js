/*
  Optional configuration. Leave syncUrl empty to run the estimate builder fully in the browser
  (estimates and the price book live in localStorage). To sync saved estimates to your own
  Google Sheet through an Apps Script web app, set both values below.
*/
window.H2N_CONFIG = {
  syncUrl: '',  // Apps Script web app URL (ends in /exec)
  sheetUrl: ''  // link to the Google Sheet that opens from the "Open Project Sheet" link
};
