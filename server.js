const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`\n🦸 Times Table Hero is running!`);
  console.log(`   Open http://localhost:${PORT} in your browser\n`);
  console.log(`   Press Ctrl+C to stop.\n`);
});
