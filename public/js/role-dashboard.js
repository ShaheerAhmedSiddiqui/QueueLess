document.addEventListener('DOMContentLoaded', () => {
  const sidebar = document.getElementById('roleSidebar');
  const backdrop = document.querySelector('[data-sidebar-close]');
  const toggle = document.querySelector('[data-sidebar-toggle]');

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

  const feedback = document.getElementById('roleFeedback');
  let feedbackTimer;
  const showFeedback = message => {
    if (!feedback) return;
    feedback.textContent = message;
    feedback.classList.add('is-visible');
    window.clearTimeout(feedbackTimer);
    feedbackTimer = window.setTimeout(() => feedback.classList.remove('is-visible'), 4200);
  };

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

  document.querySelectorAll('[data-preview-form]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      showFeedback('Preview only: settings were not saved because the backend update endpoint is not implemented.');
    });
  });
});
