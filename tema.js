// Roda antes da tela aparecer: aplica o tema escolhido neste aparelho, sem piscar em branco.
try { const t = localStorage.getItem('tema'); if (t == 'claro' || t == 'escuro') document.documentElement.dataset.tema = t; } catch { /* sem armazenamento: segue o aparelho */ }
