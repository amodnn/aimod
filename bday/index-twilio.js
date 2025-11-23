// Birthday WhatsApp Scheduler
// Install dependencies: npm install xlsx twilio node-cron dotenv

const XLSX = require('xlsx');
const twilio = require('twilio');
const cron = require('node-cron');
require('dotenv').config();


// Configuration
const config = {
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID,
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN,
  twilioWhatsAppNumber: process.env.TWILIO_WHATSAPP_NUMBER, // Format: whatsapp:+14155238886
  excelFilePath: './birthdays.xlsx',
  checkTime: '09:00' // Time to check daily (24-hour format)
};

console.log('Account SID:', config.twilioAccountSid ? '✓ Loaded' : '✗ Missing');
console.log('Auth Token:', config.twilioAuthToken ? '✓ Loaded' : '✗ Missing');
console.log('WhatsApp Number:', config.twilioWhatsAppNumber);


// Initialize Twilio client
const client = twilio(config.twilioAccountSid, config.twilioAuthToken);

// Read birthdays from Excel file
function readBirthdaysFromExcel(filePath) {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);
    console.log('data='+data);
    
    return data.map(row => ({
      name: row.Name || row.name,
      phone: row.Phone || row.phone,
      birthday: row.Birthday || row.birthday,
      customMessage: row.CustomMessage || row.customMessage || null
    }));
  } catch (error) {
    console.error('Error reading Excel file:', error);
    return [];
  }
}

// Alternative: Read from Google Sheets (requires google-spreadsheet package)
async function readBirthdaysFromGoogleSheets(spreadsheetId, sheetName = 'Sheet1') {
  const { GoogleSpreadsheet } = require('google-spreadsheet');
  const { JWT } = require('google-auth-library');
  
  try {
    const serviceAccountAuth = new JWT({
      email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
    });
    
    const doc = new GoogleSpreadsheet(spreadsheetId, serviceAccountAuth);
    await doc.loadInfo();
    
    const sheet = doc.sheetsByTitle[sheetName];
    const rows = await sheet.getRows();
    
    return rows.map(row => ({
      name: row.get('Name'),
      phone: row.get('Phone'),
      birthday: row.get('Birthday'),
      customMessage: row.get('CustomMessage') || null
    }));
  } catch (error) {
    console.error('Error reading Google Sheets:', error);
    return [];
  }
}

// Check if today is someone's birthday
function isBirthdayToday(birthdayStr) {
  const today = new Date();
  const birthday = new Date(birthdayStr);
  console.log('today='+today);
  console.log('birthday='+birthday);
  
  return (
    birthday.getDate() === today.getDate() &&
    birthday.getMonth() === today.getMonth()
  );
}

// Generate personalized message
function generateMessage(name, customMessage = null) {
  if (customMessage) {
    return customMessage.replace('{name}', name);
  }
  
  const messages = [
    `🎉 Happy Birthday ${name}! 🎂 Wishing you an amazing day filled with joy and wonderful surprises!`,
    `🎈 Happy Birthday ${name}! 🎁 May this year bring you happiness, success, and all your heart desires!`,
    `🌟 Wishing you the happiest of birthdays, ${name}! 🎊 May your special day be as wonderful as you are!`,
    `🎂 Happy Birthday ${name}! 🎉 Hope your day is filled with love, laughter, and cake!`,
    `🎁 Many happy returns of the day, ${name}! 🎈 Wishing you health, wealth, and happiness!`
  ];
  
  return messages[Math.floor(Math.random() * messages.length)];
}

// Send WhatsApp message via Twilio
async function sendWhatsAppMessage(to, message) {
  try {
    // Ensure phone number is in correct format (e.g., +919876543210)
    const formattedNumber = to.startsWith('+') ? to : `+${to}`;
    
    const result = await client.messages.create({
      body: message,
      from: config.twilioWhatsAppNumber,
      to: `whatsapp:${formattedNumber}`
    });
    
    console.log(`✓ Message sent to ${to}: ${result.sid}`);
    return true;
  } catch (error) {
    console.error(`✗ Failed to send message to ${to}:`, error.message);
    return false;
  }
}

// Main function to check and send birthday wishes
async function checkAndSendBirthdayWishes() {
  console.log(`\n[${new Date().toISOString()}] Checking for birthdays...`);
  
  // Read birthdays from Excel (or use Google Sheets function)
  const birthdays = readBirthdaysFromExcel(config.excelFilePath);
  
  // For Google Sheets, uncomment below and comment above:
  // const birthdays = await readBirthdaysFromGoogleSheets('YOUR_SPREADSHEET_ID');
  
  if (birthdays.length === 0) {
    console.log('No birthday data found.');
    return;
  }
  
  console.log(`Found ${birthdays.length} contacts in the database.`);
  
  let birthdayCount = 0;
  
  for (const person of birthdays) {
    console.log('person='+person.name);
    console.log('person birthday='+person.birthday);
    if (isBirthdayToday(person.birthday)) {
      birthdayCount++;
      console.log(`🎂 It's ${person.name}'s birthday!`);
      
      const message = generateMessage(person.name, person.customMessage);
      await sendWhatsAppMessage(person.phone, message);
      
      // Add delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  if (birthdayCount === 0) {
    console.log('No birthdays today.');
  } else {
    console.log(`\n🎉 Sent ${birthdayCount} birthday wishes!`);
  }
}

// Schedule daily check
function startScheduler() {
  console.log('🚀 Birthday Scheduler Started!');
  console.log(`⏰ Scheduled to check daily at ${config.checkTime}`);
  
  // Run immediately on start (for testing)
  checkAndSendBirthdayWishes();
  
  // Schedule daily at specified time
  cron.schedule(`0 ${config.checkTime.split(':')[1]} ${config.checkTime.split(':')[0]} * * *`, () => {
    checkAndSendBirthdayWishes();
  });
}

// Start the scheduler
startScheduler();

// Export functions for testing
module.exports = {
  readBirthdaysFromExcel,
  readBirthdaysFromGoogleSheets,
  isBirthdayToday,
  generateMessage,
  sendWhatsAppMessage,
  checkAndSendBirthdayWishes
};