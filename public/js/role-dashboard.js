document.addEventListener('DOMContentLoaded', () => {
  const sidebar = document.getElementById('roleSidebar');
  const backdrop = document.querySelector('[data-sidebar-close]');
  const toggle = document.querySelector('[data-sidebar-toggle]');
  const feedback = document.getElementById('roleFeedback');
  const csrfToken = document.querySelector('meta[name="csrf-token"]')?.content || '';

  const closeSidebar = () => {
    sidebar?.classList.remove('is-open');
    backdrop?.classList.remove('is-visible');
  };

  toggle?.addEventListener('click', () => {
    sidebar?.classList.toggle('is-open');
    backdrop?.classList.toggle('is-visible');
  });
  backdrop?.addEventListener('click', closeSidebar);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSidebar();
  });

  let feedbackTimer;
  const showFeedback = message => {
    if (!feedback) return;
    feedback.textContent = message;
    feedback.classList.add('is-visible');
    window.clearTimeout(feedbackTimer);
    feedbackTimer = window.setTimeout(() => feedback.classList.remove('is-visible'), 4200);
  };

  async function sendJson(url, method, payload) {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken
      },
      body: JSON.stringify(payload || {})
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success === false) {
      throw new Error(result.message || 'The request could not be completed.');
    }
    return result;
  }

  document.querySelectorAll('[data-preview-notice]').forEach(button => {
    button.addEventListener('click', () => showFeedback(button.dataset.previewNotice));
  });

  const applyTableFilters = table => {
    if (!table) return;
    const searchInput = document.querySelector('[data-table-search="' + table.id + '"]');
    const filters = Array.from(document.querySelectorAll('[data-table-filter]'))
      .filter(select => select.dataset.tableFilter === table.id);

    table.querySelectorAll('tbody tr').forEach(row => {
      const query = (searchInput?.value || '').trim().toLowerCase();
      const searchMatch = !query || row.textContent.toLowerCase().includes(query);
      const selectMatch = filters.every(select => {
        const column = Number(select.dataset.filterColumn);
        const cell = row.cells[column];
        const value = (select.value || '').trim().toLowerCase();
        return !value || (cell && cell.textContent.trim().toLowerCase().includes(value));
      });
      row.hidden = !(searchMatch && selectMatch);
    });
  };

  document.querySelectorAll('[data-table-search]').forEach(input => {
    const table = document.getElementById(input.dataset.tableSearch);
    if (table) input.addEventListener('input', () => applyTableFilters(table));
  });

  document.querySelectorAll('[data-table-filter]').forEach(select => {
    const table = document.getElementById(select.dataset.tableFilter);
    if (table) select.addEventListener('change', () => applyTableFilters(table));
  });

  document.querySelectorAll('[data-queue-action]').forEach(button => {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await sendJson(
          '/staff/api/queues/' + encodeURIComponent(button.dataset.queueId) + '/status',
          'PATCH',
          { action: button.dataset.queueAction }
        );
        showFeedback('Queue status updated.');
        window.location.reload();
      } catch (error) {
        button.disabled = false;
        showFeedback(error.message);
      }
    });
  });

  document.querySelectorAll('[data-user-toggle]').forEach(button => {
    button.addEventListener('click', async () => {
      const isActive = button.dataset.active !== 'true';
      button.disabled = true;
      try {
        await sendJson('/admin/api/users/' + encodeURIComponent(button.dataset.userId) + '/status', 'PATCH', { isActive });
        window.location.reload();
      } catch (error) {
        button.disabled = false;
        showFeedback(error.message);
      }
    });
  });

  document.querySelectorAll('[data-service-toggle]').forEach(button => {
    button.addEventListener('click', async () => {
      const isActive = button.dataset.active !== 'true';
      button.disabled = true;
      try {
        await sendJson('/admin/api/services/' + encodeURIComponent(button.dataset.serviceId) + '/status', 'PATCH', { isActive });
        window.location.reload();
      } catch (error) {
        button.disabled = false;
        showFeedback(error.message);
      }
    });
  });

  document.querySelectorAll('[data-counter-toggle]').forEach(button => {
    button.addEventListener('click', async () => {
      const isOpen = button.dataset.open !== 'true';
      button.disabled = true;
      try {
        await sendJson('/admin/api/counters/' + encodeURIComponent(button.dataset.counterId) + '/status', 'PATCH', { isOpen });
        window.location.reload();
      } catch (error) {
        button.disabled = false;
        showFeedback(error.message);
      }
    });
  });

  document.querySelectorAll('[data-reassign-staff]').forEach(select => {
    select.addEventListener('change', async () => {
      const serviceId = Number(select.value);
      if (!serviceId || String(serviceId) === select.dataset.currentService) return;
      select.disabled = true;
      try {
        await sendJson('/admin/api/users/' + encodeURIComponent(select.dataset.reassignStaff) + '/service', 'PATCH', { serviceId });
        window.location.reload();
      } catch (error) {
        select.disabled = false;
        select.value = select.dataset.currentService;
        showFeedback(error.message);
      }
    });
  });

  document.querySelectorAll('[data-service-edit-toggle]').forEach(button => {
    button.addEventListener('click', () => {
      const row = document.getElementById(button.dataset.target);
      if (row) row.hidden = !row.hidden;
    });
  });

  document.querySelectorAll('[data-service-edit-cancel]').forEach(button => {
    button.addEventListener('click', () => {
      const row = button.closest('tr');
      if (row) row.hidden = true;
    });
  });

  document.querySelectorAll('[data-service-edit]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const submit = form.querySelector('[type="submit"]');
      const values = Object.fromEntries(new FormData(form).entries());

      if (submit) submit.disabled = true;

      try {
        const result = await sendJson(
          '/admin/api/services/' + encodeURIComponent(form.dataset.serviceEdit),
          'PUT',
          values
        );
        showFeedback(result.message || 'Service updated successfully.');
        window.location.reload();
      } catch (error) {
        if (submit) submit.disabled = false;
        showFeedback(error.message);
      }
    });
  });
  document.querySelectorAll('[data-admin-form]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const type = form.dataset.adminForm;
      const values = Object.fromEntries(new FormData(form).entries());
      const endpoints = {
        'create-staff': ['/admin/api/users/staff', 'POST'],
        'create-service': ['/admin/api/services', 'POST'],
        'create-counter': ['/admin/api/counters', 'POST']
      };
      const endpoint = endpoints[type];
      if (!endpoint) return;

      const submit = form.querySelector('[type="submit"]');
      if (submit) submit.disabled = true;
      try {
        const result = await sendJson(endpoint[0], endpoint[1], values);
        showFeedback(result.message || 'Saved successfully.');
        window.location.reload();
      } catch (error) {
        if (submit) submit.disabled = false;
        showFeedback(error.message);
      }
    });
  });

  document.querySelectorAll('[data-preview-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      showFeedback('Preview only: settings were not saved.');
    });
  });
});
