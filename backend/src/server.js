const { createDb } = require('./db');
const { createApp } = require('./app');
const port = process.env.PORT || 5000;
createApp(createDb()).listen(port, () => console.log(`API listening on port ${port}`));
