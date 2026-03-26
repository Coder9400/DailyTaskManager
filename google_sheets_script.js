/* 
  COPY THIS CODE INTO A NEW GOOGLE APPS SCRIPT
  1. Go to script.google.com
  2. Click "New Project"
  3. Replace the code with this content
  4. Click "Deploy" > "New Deployment"
  5. Select type "Web App"
  6. Set "Who has access" to "Anyone"
  7. Copy the "Web App URL" and paste it into script.js and admin.js
*/

function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheets()[0];
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var result = [];
  
  for (var i = 1; i < data.length; i++) {
    var obj = {};
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = data[i][j];
    }
    result.push(obj);
  }
  
  return ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheets()[0];
  
  // Create headers if sheet is empty
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["id", "name", "phone", "date", "time", "thali", "guests", "occasion", "status", "timestamp"]);
  }
  
  try {
    var data = JSON.parse(e.postData.contents);
    
    // Check if it's an update or new entry
    if (data.action === 'add') {
      sheet.appendRow([
        data.id, data.name, data.phone, data.date, data.time, 
        data.thali, data.guests, data.occasion, data.status, data.timestamp
      ]);
    } else {
      // Logic for status updates (Check-in / Cancel) could go here
      sheet.appendRow([
        data.id, data.name, data.phone, data.date, data.time, 
        data.thali, data.guests, data.occasion, data.status, data.timestamp
      ]);
    }
    
    return ContentService.createTextOutput(JSON.stringify({result: "success"}))
      .setMimeType(ContentService.MimeType.JSON);
    
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({result: "error", message: err.toString()}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
