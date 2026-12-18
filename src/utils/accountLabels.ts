const labels = {
  es: {
    title:'Mi cuenta', login:'Iniciar sesión', register:'Crear cuenta', logout:'Cerrar sesión', email:'Correo electrónico', password:'Contraseña',
    rule:'Entre 15 y 128 caracteres. Usa credenciales ficticias para esta prueba.', disabled:'Cuentas deshabilitadas en este entorno.',
    unavailable:'No se pudo conectar con el servicio de cuentas.', checking:'Comprobando servicio de cuentas…', retry:'Reintentar',
    free:'Cuenta gratuita', premium:'Cuenta Premium', payment:'Compras Premium y donativos no habilitados en esta versión de pruebas.',
    loginFirst:'Inicia sesión para usar el chat.', account:'Cuenta', memory:'La sesión, las conversaciones y las notas de la cuenta en esta prueba se mantienen solo mientras la aplicación esté abierta.',
    invalid:'Correo o contraseña incorrectos.', format:'Revisa el correo y la longitud de la contraseña.', exists:'No se pudo crear esa cuenta.', throttled:'Demasiados intentos. Espera antes de reintentar.', working:'Procesando…', close:'Cerrar'
  },
  en: {
    title:'My account', login:'Sign in', register:'Create account', logout:'Sign out', email:'Email address', password:'Password',
    rule:'15–128 characters. Use fictional credentials for this test.', disabled:'Accounts are disabled in this environment.',
    unavailable:'Could not connect to the account service.', checking:'Checking account service…', retry:'Retry',
    free:'Free account', premium:'Premium account', payment:'Premium purchases and donations are not enabled in this test build.',
    loginFirst:'Sign in to use chat.', account:'Account', memory:'In this test, account sessions, conversations and notes stay only while the app is open.',
    invalid:'Incorrect email or password.', format:'Check your email and password length.', exists:'Could not create that account.', throttled:'Too many attempts. Wait before retrying.', working:'Working…', close:'Close'
  },
  he: {
    title:'החשבון שלי', login:'כניסה', register:'יצירת חשבון', logout:'יציאה', email:'דואר אלקטרוני', password:'סיסמה',
    rule:'15–128 תווים. יש להשתמש בפרטים בדויים לצורך הבדיקה.', disabled:'חשבונות אינם זמינים בסביבה זו.',
    unavailable:'לא ניתן להתחבר לשירות החשבונות.', checking:'בודק את שירות החשבונות…', retry:'נסה שוב',
    free:'חשבון חינמי', premium:'חשבון פרימיום', payment:'רכישות פרימיום ותרומות אינן מופעלות בגרסת הבדיקה.',
    loginFirst:'יש להתחבר כדי להשתמש בצ׳אט.', account:'חשבון', memory:'בבדיקה זו החיבור לחשבון, השיחות וההערות נשמרים רק כל עוד היישום פתוח.',
    invalid:'כתובת דואר אלקטרוני או סיסמה שגויות.', format:'יש לבדוק את כתובת הדואר ואת אורך הסיסמה.', exists:'לא ניתן ליצור את החשבון.', throttled:'יותר מדי ניסיונות. יש להמתין לפני ניסיון נוסף.', working:'מעבד…', close:'סגירה'
  },
  fr: {
    title:'Mon compte', login:'Se connecter', register:'Créer un compte', logout:'Se déconnecter', email:'Adresse e-mail', password:'Mot de passe',
    rule:'15 à 128 caractères. Utilisez des identifiants fictifs pour ce test.', disabled:'Les comptes sont désactivés dans cet environnement.',
    unavailable:'Impossible de joindre le service des comptes.', checking:'Vérification du service…', retry:'Réessayer',
    free:'Compte gratuit', premium:'Compte Premium', payment:'Les achats Premium et les dons sont désactivés dans cette version de test.',
    loginFirst:'Connectez-vous pour utiliser le chat.', account:'Compte', memory:'Pour ce test, les sessions, conversations et notes du compte sont conservées uniquement tant que l’application est ouverte.',
    invalid:'Adresse ou mot de passe incorrect.', format:'Vérifiez votre adresse et la longueur du mot de passe.', exists:'Impossible de créer ce compte.', throttled:'Trop de tentatives. Patientez avant de réessayer.', working:'Traitement…', close:'Fermer'
  },
  pt: {
    title:'Minha conta', login:'Entrar', register:'Criar conta', logout:'Sair', email:'E-mail', password:'Senha',
    rule:'15 a 128 caracteres. Use credenciais fictícias neste teste.', disabled:'Contas desabilitadas neste ambiente.',
    unavailable:'Não foi possível conectar ao serviço de contas.', checking:'Verificando serviço de contas…', retry:'Tentar novamente',
    free:'Conta gratuita', premium:'Conta Premium', payment:'Compras Premium e doações não estão habilitadas nesta versão de teste.',
    loginFirst:'Entre na sua conta para usar o chat.', account:'Conta', memory:'Neste teste, sessões, conversas e notas da conta permanecem somente enquanto o aplicativo estiver aberto.',
    invalid:'E-mail ou senha incorretos.', format:'Verifique o e-mail e o tamanho da senha.', exists:'Não foi possível criar essa conta.', throttled:'Muitas tentativas. Aguarde antes de tentar novamente.', working:'Processando…', close:'Fechar'
  }
};
export function accountLabels(language: string) {
  const key = language.toLowerCase().split(/[-_]/)[0];
  return labels[Object.hasOwn(labels, key) ? key as keyof typeof labels : 'es'];
}
