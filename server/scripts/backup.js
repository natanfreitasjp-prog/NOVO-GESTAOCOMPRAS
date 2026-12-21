const { createBackup } = await import('../services/backup.js');
const f = await createBackup();
console.log('Backup criado:', f);
process.exit(0);
