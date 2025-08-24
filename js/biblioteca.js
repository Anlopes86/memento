let currentStoryId = null;
let allStories = [];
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

// Debug completo do banco de dados
async function debugDatabase() {
    const user = await checkAuth();
    if (!user) return;

    console.log('🔍 INICIANDO DEBUG DO BANCO DE DADOS...');
    
    // 1. Verificar se o usuário tem perfil
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
    
    console.log('👤 Perfil do usuário:', profile, profileError);

    // 2. Verificar membros da família
    const { data: allMembers, error: membersError } = await supabase
        .from('family_members')
        .select('*');
    
    console.log('👥 Todos os membros de família:', allMembers, membersError);

    // 3. Verificar se o usuário está em alguma família
    const { data: userMember, error: userMemberError } = await supabase
        .from('family_members')
        .select('*')
        .eq('user_id', user.id);
    
    console.log('👤 Membro do usuário atual:', userMember, userMemberError);

    // 4. Verificar todas as famílias
    const { data: allFamilies, error: familiesError } = await supabase
        .from('families')
        .select('*');
    
    console.log('🏠 Todas as famílias:', allFamilies, familiesError);

    // 5. Verificar todas as histórias
    const { data: allStoriesDebug, error: storiesError } = await supabase
        .from('stories')
        .select('*');
    
    console.log('📚 Todas as histórias:', allStoriesDebug, storiesError);

    // 6. Se o usuário tem família, verificar histórias dessa família
    if (userMember && userMember.length > 0 && userMember[0].family_id) {
        const familyId = userMember[0].family_id;
        console.log('🎯 Family ID do usuário:', familyId);
        
        const { data: familyStories, error: familyStoriesError } = await supabase
            .from('stories')
            .select('*')
            .eq('family_id', familyId);
        
        console.log('📚 Histórias da família do usuário:', familyStories, familyStoriesError);
    }

    return userMember && userMember.length > 0 ? userMember[0].family_id : null;
}

// Carregar histórias
async function loadStories() {
    const user = await checkAuth();
    if (!user) return;

    document.getElementById('loadingSection').style.display = 'block';
    document.getElementById('storiesGrid').style.display = 'none';
    document.getElementById('emptyState').style.display = 'none';

    try {
        // Executar debug primeiro
        const familyId = await debugDatabase();
        
        if (!familyId) {
            console.log('❌ Usuário não tem família. Criando uma...');
            
            // Criar família para o usuário
            const { data: newFamily, error: createFamilyError } = await supabase
                .from('families')
                .insert({
                    name: 'Minha Família',
                    created_by: user.id
                })
                .select()
                .single();
            
            if (createFamilyError) {
                console.error('❌ Erro ao criar família:', createFamilyError);
                throw createFamilyError;
            }
            
            console.log('✅ Nova família criada:', newFamily);
            
            // Adicionar usuário à família
            const { error: addMemberError } = await supabase
                .from('family_members')
                .insert({
                    family_id: newFamily.id,
                    user_id: user.id,
                    role: 'admin',
                    status: 'accepted'
                });
            
            if (addMemberError) {
                console.error('❌ Erro ao adicionar membro:', addMemberError);
                throw addMemberError;
            }
            
            console.log('✅ Usuário adicionado à família');
            
            // Recarregar a página
            window.location.reload();
            return;
        }

        // Buscar histórias da família
        console.log('🔍 Buscando histórias da família:', familyId);
        
        const { data: stories, error } = await supabase
            .from('stories')
            .select('*')
            .eq('family_id', familyId)
            .order('created_at', { ascending: false });

        console.log('📚 Histórias encontradas:', stories);
        console.log('❌ Erro (se houver):', error);

        if (error) throw error;

        // Se houver histórias, buscar os perfis dos autores
        if (stories && stories.length > 0) {
            const userIds = [...new Set(stories.map(s => s.user_id))];
            
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, name, email')
                .in('id', userIds);

            const profileMap = {};
            if (profiles) {
                profiles.forEach(profile => {
                    profileMap[profile.id] = profile;
                });
            }

            stories.forEach(story => {
                story.profiles = profileMap[story.user_id] || null;
            });
        }

        allStories = stories || [];
        displayStories(allStories);
        populateTagFilter(allStories);

    } catch (error) {
        console.error('❌ Erro ao carregar histórias:', error);
        alert('Erro ao carregar histórias: ' + error.message);
    } finally {
        document.getElementById('loadingSection').style.display = 'none';
    }
}

// Exibir histórias
function displayStories(stories) {
    const grid = document.getElementById('storiesGrid');
    grid.innerHTML = '';

    console.log('🎨 Exibindo', stories.length, 'histórias');

    if (stories.length === 0) {
        document.getElementById('storiesGrid').style.display = 'none';
        document.getElementById('emptyState').style.display = 'block';
        return;
    }

    document.getElementById('storiesGrid').style.display = 'flex';
    document.getElementById('emptyState').style.display = 'none';

    stories.forEach(story => {
        const card = createStoryCard(story);
        grid.appendChild(card);
    });
}

// Criar card de história
function createStoryCard(story) {
    const col = document.createElement('div');
    col.className = 'col-md-6 col-lg-4';

    const authorName = story.profiles?.name || story.profiles?.email || 'Anônimo';
    const tagsHtml = story.tags ? story.tags.map(tag => 
        `<span class="badge bg-secondary tag-badge">${tag}</span>`
    ).join('') : '';

    col.innerHTML = `
        <div class="card story-card" data-story-id="${story.id}">
            <div class="media-thumbnail ${story.type === 'audio' ? 'audio-thumbnail' : ''}">
                <i class="bi bi-${story.type === 'audio' ? 'music-note-beamed' : 'play-circle'}"></i>
            </div>
            <div class="card-body">
                <h5 class="card-title">${story.title}</h5>
                <p class="card-text text-muted small">
                    <i class="bi bi-person me-1"></i>${authorName}<br>
                    <i class="bi bi-calendar me-1"></i>${new Date(story.created_at).toLocaleDateString('pt-BR')}
                </p>
                <div class="mb-2">${tagsHtml}</div>
                <p class="card-text">${story.description || 'Sem descrição'}</p>
                <button class="btn btn-primary btn-sm w-100" onclick="openStory('${story.id}')">
                    <i class="bi bi-play-fill me-2"></i>Assistir/Ouvir
                </button>
            </div>
        </div>
    `;

    return col;
}

// Abrir história no modal
window.openStory = async function(storyId) {
    currentStoryId = storyId;
    const story = allStories.find(s => s.id === storyId);
    if (!story) return;

    console.log('🎬 Abrindo história:', story);

    // Preencher informações do modal
    document.getElementById('modalTitle').textContent = story.title;
    document.getElementById('modalAuthor').textContent = story.profiles?.name || story.profiles?.email || 'Anônimo';
    document.getElementById('modalDate').textContent = new Date(story.created_at).toLocaleDateString('pt-BR');
    document.getElementById('modalDescription').textContent = story.description || 'Sem descrição';

    // Tags
    const tagsContainer = document.getElementById('modalTags');
    tagsContainer.innerHTML = story.tags ? story.tags.map(tag => 
        `<span class="badge bg-secondary me-1">${tag}</span>`
    ).join('') : '';

    // Mídia
    const mediaContainer = document.getElementById('mediaContainer');
    if (story.type === 'video') {
        mediaContainer.innerHTML = `
                        <video controls class="w-100" style="max-height: 400px;">
                <source src="${story.media_url}" type="video/mp4">
                Seu navegador não suporta vídeo.
            </video>
        `;
    } else {
        mediaContainer.innerHTML = `
            <audio controls class="w-100">
                <source src="${story.media_url}" type="audio/mpeg">
                Seu navegador não suporta áudio.
            </audio>
        `;
    }

    // Carregar comentários
    await loadComments(storyId);

    // Mostrar modal
    const modal = new bootstrap.Modal(document.getElementById('storyModal'));
    modal.show();
};

// Carregar comentários
async function loadComments(storyId) {
    const commentsList = document.getElementById('commentsList');
    commentsList.innerHTML = '<div class="text-center"><div class="spinner-border spinner-border-sm" role="status"></div></div>';

    try {
        // Buscar comentários
        const { data: comments, error } = await supabase
            .from('comments')
            .select('*')
            .eq('story_id', storyId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        // Se houver comentários, buscar perfis
        if (comments && comments.length > 0) {
            const userIds = [...new Set(comments.map(c => c.user_id))];
            
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, name, email')
                .in('id', userIds);

            const profileMap = {};
            if (profiles) {
                profiles.forEach(profile => {
                    profileMap[profile.id] = profile;
                });
            }

            comments.forEach(comment => {
                comment.profiles = profileMap[comment.user_id] || null;
            });

            commentsList.innerHTML = comments.map(comment => createCommentHTML(comment)).join('');
        } else {
            commentsList.innerHTML = '<p class="text-muted text-center">Nenhum comentário ainda. Seja o primeiro!</p>';
        }
    } catch (error) {
        console.error('Erro ao carregar comentários:', error);
        commentsList.innerHTML = '<p class="text-danger">Erro ao carregar comentários</p>';
    }
}

// Criar HTML do comentário
function createCommentHTML(comment) {
    const authorName = comment.profiles?.name || comment.profiles?.email || 'Anônimo';
    const timeAgo = getTimeAgo(comment.created_at);
    const isOwner = comment.user_id === currentUser?.id;

    return `
        <div class="comment-item" data-comment-id="${comment.id}">
            <div class="d-flex justify-content-between align-items-start">
                <div>
                    <span class="comment-author">${authorName}</span>
                    <span class="comment-time ms-2">${timeAgo}</span>
                </div>
                ${isOwner ? `
                    <div class="dropdown">
                        <button class="btn btn-sm btn-link text-muted" data-bs-toggle="dropdown">
                            <i class="bi bi-three-dots"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end">
                            <li><a class="dropdown-item" href="#" onclick="editComment('${comment.id}')">Editar</a></li>
                            <li><a class="dropdown-item text-danger" href="#" onclick="deleteComment('${comment.id}')">Excluir</a></li>
                        </ul>
                    </div>
                ` : ''}
            </div>
            <div class="comment-content">${escapeHtml(comment.content)}</div>
        </div>
    `;
}

// Função para calcular tempo decorrido
function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " anos atrás";
    
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " meses atrás";
    
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " dias atrás";
    
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " horas atrás";
    
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutos atrás";
    
    return "agora mesmo";
}

// Função para escapar HTML
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// Adicionar comentário
document.getElementById('commentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const commentInput = document.getElementById('commentInput');
    const content = commentInput.value.trim();
    
    if (!content || !currentStoryId) return;
    
    const submitButton = e.target.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.innerHTML = '<span class="spinner-border spinner-border-sm" role="status"></span>';
    
    try {
        const user = await checkAuth();
        
        const { error } = await supabase
            .from('comments')
            .insert({
                story_id: currentStoryId,
                user_id: user.id,
                content: content
            });
            
        if (error) throw error;
        
        // Limpar input
        commentInput.value = '';
        
        // Recarregar comentários
        await loadComments(currentStoryId);
        
    } catch (error) {
        console.error('Erro ao adicionar comentário:', error);
        alert('Erro ao adicionar comentário');
    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = '<i class="bi bi-send"></i>';
    }
});

// Editar comentário
window.editComment = async function(commentId) {
    const commentItem = document.querySelector(`[data-comment-id="${commentId}"]`);
    const contentDiv = commentItem.querySelector('.comment-content');
    const currentContent = contentDiv.textContent;
    
    const newContent = prompt('Editar comentário:', currentContent);
    if (newContent === null || newContent.trim() === '') return;
    
    try {
        const { error } = await supabase
            .from('comments')
            .update({ content: newContent.trim() })
            .eq('id', commentId);
            
        if (error) throw error;
        
        // Recarregar comentários
        await loadComments(currentStoryId);
        
    } catch (error) {
        console.error('Erro ao editar comentário:', error);
        alert('Erro ao editar comentário');
    }
};

// Deletar comentário
window.deleteComment = async function(commentId) {
    if (!confirm('Tem certeza que deseja excluir este comentário?')) return;
    
    try {
        const { error } = await supabase
            .from('comments')
            .delete()
            .eq('id', commentId);
            
        if (error) throw error;
        
        // Recarregar comentários
        await loadComments(currentStoryId);
        
    } catch (error) {
        console.error('Erro ao deletar comentário:', error);
        alert('Erro ao deletar comentário');
    }
};

// Filtros
function populateTagFilter(stories) {
    const tagFilter = document.getElementById('tagFilter');
    const allTags = new Set();
    
    stories.forEach(story => {
        if (story.tags) {
            story.tags.forEach(tag => allTags.add(tag));
        }
    });
    
    tagFilter.innerHTML = '<option value="">Todas as tags</option>';
    Array.from(allTags).sort().forEach(tag => {
        const option = document.createElement('option');
        option.value = tag;
        option.textContent = tag;
        tagFilter.appendChild(option);
    });
}

// Aplicar filtros
document.getElementById('filterBtn').addEventListener('click', () => {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const typeFilter = document.getElementById('typeFilter').value;
    const tagFilter = document.getElementById('tagFilter').value;
    
    const filteredStories = allStories.filter(story => {
        const matchesSearch = !searchTerm || 
            story.title.toLowerCase().includes(searchTerm) ||
            (story.description && story.description.toLowerCase().includes(searchTerm));
            
        const matchesType = !typeFilter || story.type === typeFilter;
        
        const matchesTag = !tagFilter || (story.tags && story.tags.includes(tagFilter));
        
        return matchesSearch && matchesType && matchesTag;
    });
    
    displayStories(filteredStories);
});

// Filtro em tempo real na busca
document.getElementById('searchInput').addEventListener('input', (e) => {
    if (e.target.value === '') {
        displayStories(allStories);
    }
});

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
    console.log('🚀 Iniciando biblioteca...');
    loadStories();
});