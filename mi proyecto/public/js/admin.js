document.addEventListener('DOMContentLoaded', () => {
  const deleteModal = new bootstrap.Modal(document.getElementById('deleteModal'));
  let modAEliminar = null;

  // Delegate click events for delete buttons on cards
  document.addEventListener('click', (e) => {
    const deleteBtn = e.target.closest('.btn-delete');
    if (deleteBtn) {
      modAEliminar = deleteBtn.dataset.id;
      const modName = deleteBtn.dataset.name;
      document.getElementById('deleteModName').textContent = modName;
      deleteModal.show();
    }
  });

  // Confirm delete
  document.getElementById('confirmDeleteBtn')?.addEventListener('click', async () => {
    if (!modAEliminar) return;

    const btn = document.getElementById('confirmDeleteBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Eliminando...';

    try {
      const response = await fetch(`/api/mods/${modAEliminar}`, { method: 'DELETE' });
      const result = await response.json();

      if (result.success) {
        const card = document.getElementById(`card-${modAEliminar}`);
        if (card) {
          card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
          card.style.opacity = '0';
          card.style.transform = 'scale(0.9)';
          setTimeout(() => {
            card.remove();
            
            // Check if grid is empty
            const grid = document.querySelector('.mods-grid');
            if (grid && grid.children.length === 0) {
              grid.outerHTML = `
                <div class="empty-state mb-5">
                  <i class="bi bi-inbox"></i>
                  <h4 class="fw-bold">No hay mods registrados aún</h4>
                  <p>Haz clic en "Registrar Mod" para empezar</p>
                </div>`;
            }
          }, 300);
        }
        deleteModal.hide();
      } else {
        alert(`❌ Error: ${result.message}`);
      }
    } catch (error) {
      alert('❌ Error de conexión al eliminar');
    } finally {
      btn.disabled = false;
      btn.innerHTML = 'Eliminar';
      modAEliminar = null;
    }
  });

  // Reset on modal close
  document.getElementById('deleteModal')?.addEventListener('hidden.bs.modal', () => {
    modAEliminar = null;
  });

  // ==== SEARCH AND FILTERING LOGIC ====
  const searchInput = document.getElementById('adminSearchInput');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('.mod-card');
  const noResultsMsg = document.getElementById('noResultsMsg');
  
  let currentCategory = 'all';
  let currentSearch = '';

  function filterCards() {
    let visibleCount = 0;
    
    cards.forEach(card => {
      const name = card.dataset.nombre || '';
      const author = card.dataset.autor || '';
      const category = card.dataset.categoria || '';
      
      const matchesSearch = name.includes(currentSearch) || author.includes(currentSearch);
      const matchesCategory = currentCategory === 'all' || category === currentCategory;
      
      if (matchesSearch && matchesCategory) {
        card.style.display = 'flex';
        visibleCount++;
      } else {
        card.style.display = 'none';
      }
    });
    
    if (noResultsMsg) {
      if (visibleCount === 0 && cards.length > 0) {
        noResultsMsg.classList.remove('d-none');
      } else {
        noResultsMsg.classList.add('d-none');
      }
    }
  }

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearch = e.target.value.toLowerCase();
      filterCards();
    });
  }

  filterBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      // Remove active from all
      filterBtns.forEach(b => b.classList.remove('active'));
      // Add active to clicked
      e.target.classList.add('active');
      
      currentCategory = e.target.dataset.cat;
      filterCards();
    });
  });

  // ==== LÓGICA DE PERFIL ====
  document.getElementById('profileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const usuario = document.getElementById('perfilUsuario').value;
    const correo = document.getElementById('perfilCorreo').value;
    const password = document.getElementById('perfilPassword').value;
    const msgDiv = document.getElementById('profileMessage');
    const submitBtn = e.target.querySelector('button[type="submit"]');
    
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Guardando...';
    
    try {
      const response = await fetch('/admin/perfil', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, correo, password })
      });
      
      const result = await response.json();
      
      msgDiv.classList.remove('d-none', 'alert-success', 'alert-danger', 'border-success', 'border-danger');
      
      if (result.success) {
        msgDiv.textContent = result.message;
        msgDiv.classList.add('alert-success', 'border-success');
        setTimeout(() => {
          window.location.reload(); // Recargar para reflejar cambios en la cabecera
        }, 1500);
      } else {
        msgDiv.textContent = result.message;
        msgDiv.classList.add('alert-danger', 'border-danger');
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Guardar Cambios';
      }
    } catch (error) {
      msgDiv.classList.remove('d-none', 'alert-success', 'border-success');
      msgDiv.textContent = '❌ Error de conexión.';
      msgDiv.classList.add('alert-danger', 'border-danger');
      submitBtn.disabled = false;
      submitBtn.innerHTML = 'Guardar Cambios';
    }
  });
});