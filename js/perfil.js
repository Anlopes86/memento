// perfil.js - Gerenciamento do perfil do usuário

let currentUser = null;

// Verificar autenticação
async function checkAuth() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        window.location.href = '/index.html';
        return;
    }
    currentUser = user;
    return user;
}

// Carregar dados do perfil
async function carregarPerfil() {
    const user = await checkAuth();
    if (!user) return;

    try {
        // Buscar perfil
        const { data: profile, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        if (error) throw error;

        // Preencher formulário
        document.getElementById('nome').value = profile.name || '';
        document.getElementById('email').value = profile.email;
        document.getElementById('telefone').value = profile.phone || '';
        document.getElementById('dataNascimento').value = profile.birth_date || '';
        document.getElementById('sobre').value = profile.about || '';

        // Carregar informações da família
        await carregarInfoFamilia();

    } catch (error) {
        console.error('Erro ao carregar perfil:', error);
    }
}

// Carregar informações da família
async function carregarInfoFamilia() {
    try {
        // Buscar família do usuário
        const { data: memberData, error: memberError } = await supabase
            .from('family_members')
            .select(`
                role,
                status,
                family_id,
                families (
                    id,
                    name,
                    created_at
                )
            `)
            .eq('user_id', currentUser.id)
            .single();

        const infoDiv = document.getElementById('infoFamilia');

        if (memberError || !memberData) {
            infoDiv.innerHTML = `
                <p class="text-muted">Você ainda não faz parte de uma família.</p>
                <button class="btn btn-primary btn-sm" onclick="criarFamilia()">
                    <i class="bi bi-plus-circle me-2"></i>Criar Família
                </button>
            `;
            return;
        }

        const familia = memberData.families;
        const roleText = memberData.role === 'admin' ? 'Administrador' : 'Membro';
        const statusText = memberData.status === 'accepted' ? 'Ativo' : 'Pendente';

        // Contar membros da família
        const { count } = await supabase
            .from('family_members')
            .select('*', { count: 'exact', head: true })
            .eq('family_id', familia.id)
            .eq('status', 'accepted');

        infoDiv.innerHTML = `
            <div class="row">
                <div class="col-md-6">
                    <p><strong>Nome da Família:</strong> ${familia.name}</p>
                    <p><strong>Seu Papel:</strong> ${roleText}</p>
                </div>
                <div class="col-md-6">
                    <p><strong>Status:</strong> ${statusText}</p>
                    <p><strong>Membros:</strong> ${count || 0} pessoas</p>
                </div>
            </div>
        `;

    } catch (error) {
        console.error('Erro ao carregar família:', error);
    }
}

// Salvar perfil
document.getElementById('formPerfil').addEventListener('submit', async (e) => {
    e.preventDefault();

    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalText = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Salvando...';

    try {
        const updates = {
            name: document.getElementById('nome').value.trim(),
            phone: document.getElementById('telefone').value.trim(),
            birth_date: document.getElementById('dataNascimento').value || null,
            about: document.getElementById('sobre').value.trim()
        };

        const { error } = await supabase
            .from('profiles')
            .update(updates)
            .eq('id', currentUser.id);

        if (error) throw error;

        alert('Perfil atualizado com sucesso!');

    } catch (error) {
        console.error('Erro ao salvar perfil:', error);
        alert('Erro ao salvar perfil: ' + error.message);
    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = originalText;
    }
});

// Alterar senha
document.getElementById('formSenha').addEventListener('submit', async (e) => {
    e.preventDefault();

    const novaSenha = document.getElementById('novaSenha').value;
    const confirmarSenha = document.getElementById('confirmarSenha').value;

    if (novaSenha !== confirmarSenha) {
        alert('As senhas não coincidem!');
        return;
    }

    if (novaSenha.length < 6) {
        alert('A senha deve ter pelo menos 6 caracteres!');
        return;
    }

    const submitButton = e.target.querySelector('button[type="submit"]');
    const originalText = submitButton.innerHTML;
    submitButton.disabled = true;
    submitButton.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Alterando...';

    try {
        const { error } = await supabase.auth.updateUser({
            password: novaSenha
        });

        if (error) throw error;

        alert('Senha alterada com sucesso!');
        document.getElementById('formSenha').reset();

    } catch (error) {
        console.error('Erro ao alterar senha:', error);
        alert('Erro ao alterar senha: ' + error.message);
    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = originalText;
    }
});

// Criar família
async function criarFamilia() {
    const nome = prompt('Digite o nome da família:');
    if (!nome || !nome.trim()) return;

    try {
        // Criar família
        const { data: familia, error: familiaError } = await supabase
            .from('families')
            .insert({
                name: nome.trim(),
                created_by: currentUser.id
            })
            .select()
            .single();

        if (familiaError) throw familiaError;

        // Adicionar usuário como admin
        const { error: memberError } = await supabase
            .from('family_members')
            .insert({
                family_id: familia.id,
                user_id: currentUser.id,
                role: 'admin',
                status: 'accepted'
            });

        if (memberError) throw memberError;

        alert('Família criada com sucesso!');
        await carregarInfoFamilia();

    } catch (error) {
        console.error('Erro ao criar família:', error);
        alert('Erro ao criar família: ' + error.message);
    }
}

// Logout
document.getElementById('logoutBtn').addEventListener('click', async (e) => {
    e.preventDefault();
    try {
        await supabase.auth.signOut();
        window.location.href = '/index.html';
    } catch (error) {
        console.error('Erro ao fazer logout:', error);
    }
});

// Inicializar
document.addEventListener('DOMContentLoaded', () => {
    carregarPerfil();
});