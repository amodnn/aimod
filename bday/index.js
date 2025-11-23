// Birthday WhatsApp Scheduler - Personal WhatsApp Version
// Install: npm install whatsapp-web.js qrcode-terminal xlsx node-cron

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const XLSX = require('xlsx');
const cron = require('node-cron');

// Configuration
const config = {
  excelFilePath: './birthdays.xlsx',
  checkTime: '09:00', // Time to check daily (24-hour format)
  autoStart: true
};

// Initialize WhatsApp client with persistent session
const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: './whatsapp-session'
  }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

// QR Code event - scan this with your WhatsApp
client.on('qr', (qr) => {
  console.log('\n📱 Scan this QR code with your WhatsApp:');
  console.log('Open WhatsApp → Settings → Linked Devices → Link a Device\n');
  qrcode.generate(qr, { small: true });
});

// Ready event
client.on('ready', () => {
  console.log('✅ WhatsApp is ready!');
  console.log(`⏰ Scheduled to check daily at ${config.checkTime}`);
  
  if (config.autoStart) {
    // Run immediately on start for testing
    checkAndSendBirthdayWishes();
    
    // Schedule daily check
    const [hour, minute] = config.checkTime.split(':');
    cron.schedule(`${minute} ${hour} * * *`, () => {
      checkAndSendBirthdayWishes();
    });
  }
});

// Authentication success
client.on('authenticated', () => {
  console.log('🔐 WhatsApp authenticated successfully!');
});

// Authentication failure
client.on('auth_failure', (msg) => {
  console.error('❌ Authentication failed:', msg);
});

// Disconnected event
client.on('disconnected', (reason) => {
  console.log('⚠️ WhatsApp disconnected:', reason);
  console.log('Restart the app and scan QR code again.');
});

// Convert Excel serial date to JavaScript Date
function excelDateToJSDate(serial) {
  if (typeof serial === 'string') {
    return serial;
  }
  
  const utc_days = Math.floor(serial - 25569);
  const utc_value = utc_days * 86400;
  const date_info = new Date(utc_value * 1000);
  
  return date_info.toISOString().split('T')[0];
}

// Read birthdays from Excel file
function readBirthdaysFromExcel(filePath) {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);
    
    return data.map(row => {
      const birthdayValue = row.Birthday || row.birthday;
      
      return {
        name: row.Name || row.name,
        phone: row.Phone || row.phone,
        birthday: excelDateToJSDate(birthdayValue),
        customMessage: row.CustomMessage || row.customMessage || null
      };
    });
  } catch (error) {
    console.error('Error reading Excel file:', error);
    return [];
  }
}

// Check if today is someone's birthday
function isBirthdayToday(birthdayStr) {
  const today = new Date();
  const birthday = new Date(birthdayStr);
  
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

// Format phone number for WhatsApp
function formatWhatsAppNumber(phone) {
  // Remove all non-numeric characters except +
  let cleaned = phone.replace(/[^\d+]/g, '');
  
  // Remove + and any leading zeros
  cleaned = cleaned.replace(/^\+/, '').replace(/^0+/, '');
  
  // For Indian numbers, ensure country code
  if (cleaned.length === 10) {
    cleaned = '91' + cleaned; // Add India country code
  }
  
  // Return in WhatsApp format: countrycode + number + @c.us
  return cleaned + '@c.us';
}

// Send WhatsApp message
async function sendWhatsAppMessage(to, message) {
  try {
    const chatId = formatWhatsAppNumber(to);
    
    console.log(`Sending to: ${chatId}`);
    
    await client.sendMessage(chatId, message);
    
    console.log(`✓ Message sent to ${to}`);
    return true;
  } catch (error) {
    console.error(`✗ Failed to send message to ${to}:`, error.message);
    return false;
  }
}

// Main function to check and send birthday wishes
async function checkAndSendBirthdayWishes() {
  console.log(`\n[${new Date().toISOString()}] Checking for birthdays...`);
  
  const birthdays = readBirthdaysFromExcel(config.excelFilePath);
  
  if (birthdays.length === 0) {
    console.log('No birthday data found.');
    return;
  }
  
  console.log(`Found ${birthdays.length} contacts in the database.`);
  
  let birthdayCount = 0;
  
  for (const person of birthdays) {
    if (isBirthdayToday(person.birthday)) {
      birthdayCount++;
      console.log(`🎂 It's ${person.name}'s birthday!`);
      
      const message = generateMessage(person.name, person.customMessage);
      await sendWhatsAppMessage(person.phone, message);
      
      // Add delay to avoid spam detection
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  
  if (birthdayCount === 0) {
    console.log('No birthdays today.');
  } else {
    console.log(`\n🎉 Sent ${birthdayCount} birthday wishes!`);
  }
}

// Initialize WhatsApp client
console.log('🚀 Starting Birthday Scheduler with Personal WhatsApp...');
console.log('📱 Please wait for QR code to appear...\n');

client.initialize();

// Manual trigger function for testing
async function sendTestMessage(phone, name) {
  const message = generateMessage(name);
  await sendWhatsAppMessage(phone, message);
}

// Export functions for manual use
module.exports = {
  client,
  checkAndSendBirthdayWishes,
  sendTestMessage
};