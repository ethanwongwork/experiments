import fs from 'fs';
fs.writeFileSync('chappe.html', fs.readFileSync('posters.html', 'utf8').replace('__IMAGES__', fs.readFileSync('images.json', 'utf8')));
