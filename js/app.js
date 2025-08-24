// app.js - Funções principais do aplicativo
function mostrarAlertaBootstrap(mensagem, tipo = 'danger', tempo = 4000) {
    const container = document.getElementById('alertContainer');
    const id = 'alert-' + Date.now();
    const alert = document.createElement('div');
    alert.className = `alert alert-${tipo} alert-dismissible fade show`;
    alert.id = id;
    alert.role = 'alert';
    alert.innerHTML = `
        ${mensagem}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    container.appendChild(alert);
    setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('show');
    }, tempo);
}

// Mostrar modal de login
function mostrarLogin() {
    const cadastroModal = bootstrap.Modal.getInstance(document.getElementById('cadastroModal'));
    if (cadastroModal) cadastroModal.hide();
    
    const loginModal = new bootstrap.Modal(document.getElementById('loginModal'));
    loginModal.show();
}

// Mostrar modal de cadastro
function mostrarCadastro() {
    const loginModal = bootstrap.Modal.getInstance(document.getElementById('loginModal'));
    if (loginModal) loginModal.hide();
    
    const cadastroModal = new bootstrap.Modal(document.getElementById('cadastroModal'));
    cadastroModal.show();
}

// Fazer login
async function fazerLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const senha = document.getElementById('loginSenha').value;
    const btnLogin = event.target.querySelector('button[type="submit"]');
    
    try {
        btnLogin.disabled = true;
        btnLogin.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Entrando...';
        
        await loginComSupabase(email, senha);
        window.location.href = 'dashboard.html';
        
    } catch (error) {
        mostrarAlertaBootstrap('Erro ao fazer login: ' + error.message, 'danger');
        btnLogin.disabled = false;
        btnLogin.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>Entrar';
    }
}

// Criar conta
async function criarConta(event) {
    event.preventDefault();
    
    const nome = document.getElementById('cadastroNome').value;
    const email = document.getElementById('cadastroEmail').value;
    const senha = document.getElementById('cadastroSenha').value;
    const btnCadastro = event.target.querySelector('button[type="submit"]');
    
    try {
        btnCadastro.disabled = true;
        btnCadastro.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Criando conta...';
        
        await criarContaSupabase(email, senha, nome);
        mostrarAlertaBootstrap('Conta criada com sucesso! Verifique seu email para confirmar.', 'success');
        mostrarLogin();
        
    } catch (error) {
        mostrarAlertaBootstrap('Erro ao criar conta: ' + error.message, 'danger');
        btnCadastro.disabled = false;
        btnCadastro.innerHTML = '<i class="bi bi-person-plus me-2"></i>Criar Conta';
    }
}

// Sair
async function sair() {
    try {
        await logout();
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Erro ao sair:', error);
    }
}

// Verificar autenticação
async function verificarAutenticacao() {
    const session = await verificarSessao();
    const paginaAtual = window.location.pathname.split('/').pop();
    const paginasProtegidas = ['dashboard.html', 'gravar.html', 'biblioteca.html'];
    
    if (!session && paginasProtegidas.includes(paginaAtual)) {
        window.location.href = 'index.html';
    }
    
    if (session && paginaAtual === 'index.html') {
        window.location.href = 'dashboard.html';
    }
    
    if (session) {
        const nomeEl = document.getElementById('nomeUsuario');
        if (nomeEl) {
            nomeEl.textContent = session.user.user_metadata?.nome || session.user.email.split('@')[0];
        }
    }
}

// Mostrar modelos de entrevista
function mostrarModelos() {
    const modal = new bootstrap.Modal(document.getElementById('modelosModal'));
    modal.show();
}

// Adicione AQUI:
function usarModelo(tipo) {
    const modelos = {
        vida: [
            "Como foi sua infância?",
            "Quais foram os momentos mais marcantes da sua vida?",
            "Que conselhos você daria para as próximas gerações?"
        ],
        infancia: [
            "Qual sua lembrança mais antiga?",
            "Como era sua casa quando criança?",
            "Quais brincadeiras você mais gostava?"
        ],
        tradicoes: [
            "Quais tradições familiares você mantém até hoje?",
            "Tem alguma receita ou costume especial na família?",
            "Como são as festas em família?"
        ]
    };
    localStorage.setItem('perguntasModelo', JSON.stringify(modelos[tipo]));
    // Fecha o modal (opcional)
    const modal = bootstrap.Modal.getInstance(document.getElementById('modelosModal'));
    if (modal) modal.hide();
    // Redireciona para a página de gravação
    window.location.href = 'gravar.html';
}

// Upload de arquivo para Supabase Storage
async function uploadArquivo(arquivo, bucket) {
    try {
        const user = await obterUsuarioAtual();
        const timestamp = Date.now();
        const extensao = arquivo.name.split('.').pop();
        const nomeArquivo = `${user.id}/${timestamp}.${extensao}`;
        
        const { data, error } = await supabase.storage
            .from(bucket)
            .upload(nomeArquivo, arquivo);
        
        if (error) throw error;
        
        // Obter URL pública
        const { data: { publicUrl } } = supabase.storage
            .from(bucket)
            .getPublicUrl(nomeArquivo);
        
        return publicUrl;
    } catch (error) {
        console.error('Erro no upload:', error);
        throw error;
    }
}

async function salvarHistoria(historia) {
    try {
        const user = await obterUsuarioAtual();
        
        const { data, error } = await supabase
            .from('stories')
            .insert([{
                ...historia,
                user_id: user.id,
                created_at: new Date().toISOString()
            }])
            .select();
        
        if (error) throw error;
        return data[0];
    } catch (error) {
        console.error('Erro ao salvar história:', error);
        throw error;
    }
}

// Carregar histórias
async function carregarHistorias() {
    try {
        const user = await obterUsuarioAtual();
        
        const { data, error } = await supabase
            .from('stories')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        return data || [];
    } catch (error) {
        console.error('Erro ao carregar histórias:', error);
        throw error;
    }
}

// Inicializar quando o DOM carregar
document.addEventListener('DOMContentLoaded', () => {
    verificarAutenticacao();
});

// Função para abrir modal de convidar família
function abrirConvidarFamilia() {
    carregarConvites();
    const modal = new bootstrap.Modal(document.getElementById('convidarFamiliaModal'));
    modal.show();
}

// Enviar convite
async function enviarConvite() {
    const nome = document.getElementById('nomeConvidado').value.trim();
    const email = document.getElementById('emailConvidado').value.trim();
    const mensagem = document.getElementById('mensagemConvite').value.trim();
    
    if (!nome || !email) {
        mostrarAlertaBootstrap('Por favor, preencha nome e email', 'warning');
        return;
    }
    
    try {
        const user = await obterUsuarioAtual();
        
        // Salvar convite no banco
        const { data, error } = await supabase
            .from('convites_familia')
            .insert([{
                user_id: user.id,
                nome_convidado: nome,
                email_convidado: email,
                mensagem: mensagem || `Olá ${nome}! Você foi convidado(a) para fazer parte do acervo de memórias da nossa família no Memento.`,
                status: 'pendente',
                created_at: new Date().toISOString()
            }])
            .select();
        
        if (error) throw error;
        
        mostrarAlertaBootstrap(`Convite registrado para ${nome} (${email})!`, 'success');
        
        // Limpar formulário
        document.getElementById('formConvite').reset();
        
        // Recarregar lista
        carregarConvites();
        
    } catch (error) {
        console.error('Erro ao enviar convite:', error);
        mostrarAlertaBootstrap('Erro ao enviar convite: ' + error.message, 'danger');
    }
}

// Carregar convites enviados
async function carregarConvites() {
    try {
        const user = await obterUsuarioAtual();
        
        const { data, error } = await supabase
            .from('convites_familia')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        const container = document.getElementById('listaConvites');
        
        if (!data || data.length === 0) {
            container.innerHTML = '<p class="text-muted small">Nenhum convite enviado ainda.</p>';
            return;
        }
        
        container.innerHTML = data.map(convite => `
            <div class="list-group-item">
                <div class="d-flex w-100 justify-content-between">
                    <div>
                        <h6 class="mb-1">${convite.nome_convidado}</h6>
                        <p class="mb-1 small">${convite.email_convidado}</p>
                    </div>
                    <small class="${convite.status === 'aceito' ? 'text-success' : 'text-warning'}">
                        ${convite.status === 'aceito' ? 'Aceito' : 'Pendente'}
                    </small>
                </div>
                <small class="text-muted">
                    Enviado em ${new Date(convite.created_at).toLocaleDateString('pt-BR')}
                </small>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Erro ao carregar convites:', error);
        mostrarAlertaBootstrap('Erro ao carregar convites: ' + error.message, 'danger');
    }
}