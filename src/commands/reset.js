const db = require('../database/db');

module.exports = {
    name: 'reset',
    description: 'Efface tout votre historique de trading.',
    async execute(message, args) {
        try {
            await db.resetTrades(message.author.id);
            await message.reply('✅ Votre historique de trading a été effacé avec succès. Vous pouvez repartir à zéro !');
        } catch (error) {
            console.error(error);
            await message.reply('❌ Erreur lors de la réinitialisation de l\'historique.');
        }
    },
};
