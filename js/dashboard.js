// Use apenas o objeto supabase criado em config.js

async function checkAuth() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        window.location.href = '/index.html';
        return;
    }
    return user;
}

// Carregar informações do usuário
async function loadUserInfo() {
    const user = await checkAuth();
    if (!user) return;

    // Buscar perfil do usuário
    const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

    if (profile) {
        document.getElementById('nomeUsuario').textContent = profile.name || user.email;
    } else {
        document.getElementById('nomeUsuario').textContent = user.email;
    }
}

// Carrega o total de histórias e horas gravadas
async function loadStats() {
    const user = await checkAuth();
    if (!user) return;

    // Busca a família do usuário
    const { data: memberData } = await supabase
        .from('family_members')
        .select('family_id')
        .eq('user_id', user.id)
        .eq('status', 'accepted')
        .single();

    if (!memberData) return;

    // Busca todas as histórias da família
    const { data: stories } = await supabase
        .from('stories')
        .select('duration')
        .eq('family_id', memberData.family_id);

    // Conta o total de histórias
    document.getElementById('totalHistorias').textContent = stories.length;

    // Soma o total de segundos e converte para horas
    const totalSegundos = stories.reduce((soma, s) => soma + (s.duration || 0), 0);
    const totalHoras = (totalSegundos / 3600).toFixed(1);
    document.getElementById('horasGravadas').textContent = `${totalHoras}h`;
}

// Carrega as histórias recentes na página inicial
async function loadRecentStories() {
    const user = await checkAuth();
    if (!user) return;

    // Buscar o family_id do usuário
    const { data: memberData, error: memberError } = await supabase
        .from('family_members')
        .select('family_id')
        .eq('user_id', user.id)
        .eq('status', 'accepted')
        .single();

    const storiesList = document.getElementById('historiasRecentes');
    if (memberError || !memberData) {
        storiesList.innerHTML = 
            '<div class="col-12 text-center py-5"><p class="text-muted">Você ainda não faz parte de uma família.</p></div>';
        return;
    }

    // Buscar as 5 histórias mais recentes da família
    const { data: stories, error: storiesError } = await supabase
        .from('stories')
        .select('*')
        .eq('family_id', memberData.family_id)
        .order('created_at', { ascending: false })
        .limit(5);

    // LOG para depuração
    console.log('Histórias encontradas:', stories);

    if (storiesError || !stories || stories.length === 0) {
        storiesList.innerHTML = `<div class="col-12 text-center py-5">
            <p class="text-muted">Nenhuma história ainda. Comece gravando sua primeira memória!</p>
            <a href="gravar.html" class="btn btn-primary">
                <i class="bi bi-mic me-2"></i>Gravar Primeira História
            </a>
        </div>`;
        return;
    }

    storiesList.innerHTML = stories.map(story => `
        <div class="col-md-6 col-lg-4 mb-3">
            <div class="card h-100">
                <div class="card-body">
                    <h5 class="card-title">
                        ${story.media_url ? `
                            <a href="${story.media_url}" target="_blank" style="text-decoration:none;">
                                ${story.title || 'Sem título'}
                            </a>
                        ` : (story.title || 'Sem título')}
                    </h5>
                    <p class="card-text text-muted small">
                        <i class="bi bi-calendar me-1"></i>
                        ${new Date(story.created_at).toLocaleDateString('pt-BR')}
                    </p>
                    <p class="card-text">${story.description || ''}</p>
                    ${story.media_url ? (
                        story.type === 'video'
                            ? `<video src="${story.media_url}" controls class="w-100 mt-2" style="max-height:180px;"></video>`
                            : `<audio src="${story.media_url}" controls class="w-100 mt-2"></audio>`
                    ) : ''}
                </div>
            </div>
        </div>
    `).join('');
}

// Inicializar dashboard
async function initDashboard() {
    await checkAuth();
    await loadUserInfo();
    await loadStats();
    await loadRecentStories();
}

// Carregar ao iniciar
document.addEventListener('DOMContentLoaded', initDashboard);