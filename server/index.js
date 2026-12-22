'use strict';
// 실행: ADMIN_TOKEN=... node server/index.js   (Node 22.13 이상)
const { create } = require('./app.js');
const token = process.env.ADMIN_TOKEN || '';
if (token && token.length < 16) { console.error('ADMIN_TOKEN은 16자 이상으로 정하세요.'); process.exit(1); }
const port = +(process.env.PORT || 8080);
const app = create({ db: process.env.DB_PATH || 'data/bias-atlas.sqlite', adminToken: token });
app.server.listen(port, () => console.log('http://localhost:' + port + (token ? '' : '  (ADMIN_TOKEN이 없어 관리자 기능은 꺼져 있습니다)')));
['SIGINT', 'SIGTERM'].forEach((s) => process.on(s, () => app.close().then(() => process.exit(0))));
