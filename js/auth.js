// auth.js - Funções de autenticação

// Variável global para usuário atual
let usuarioAtual = null;

// Login
async function loginComSupabase(email, senha) {
    try {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: senha
        });
        
        if (error) throw error;
        return data.user;
    } catch (error) {
        console.error('Erro no login:', error);
        throw error;
    }
}

// Criar conta
async function criarContaSupabase(email, senha, nome) {
    try {
        const { data, error } = await supabase.auth.signUp({
            email: email,
            password: senha,
            options: {
                data: {
                    nome: nome
                }
            }
        });
        
        if (error) throw error;
        return data.user;
    } catch (error) {
        console.error('Erro ao criar conta:', error);
        throw error;
    }
}

// Logout
async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
}

// Verificar sessão
async function verificarSessao() {
    const { data: { session } } = await supabase.auth.getSession();
    return session;
}

// Obter usuário atual
async function obterUsuarioAtual() {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
}

// Observer de autenticação
supabase.auth.onAuthStateChange((event, session) => {
    if (session) {
        usuarioAtual = session.user;
        console.log('Usuário logado:', usuarioAtual.email);
    } else {
        usuarioAtual = null;
        console.log('Usuário deslogado');
    }
});