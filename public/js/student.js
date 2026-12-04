document.addEventListener('DOMContentLoaded', () => {
  const joinButtons = document.querySelectorAll('[data-join-service]');
  const modalElement = document.getElementById('joinQueueModal');
  const serviceNameElement = document.getElementById('selectedServiceName');
  const serviceIdInput = document.getElementById('selectedServiceId');

  if (modalElement && serviceNameElement && serviceIdInput) {
    joinButtons.forEach(button => {
      button.addEventListener('click', () => {
        serviceNameElement.textContent = button.dataset.serviceName || '';
        serviceIdInput.value = button.dataset.joinService || '';
        bootstrap.Modal.getOrCreateInstance(modalElement).show();
      });
    });
  }

  document.querySelectorAll('.progress-bar[data-width]').forEach(bar => {
    const width = Math.max(0, Math.min(100, Number(bar.dataset.width) || 0));
    bar.style.width = width + '%';
  });

  const searchInput = document.getElementById('historySearch');
  const statusFilter = document.getElementById('historyStatus');
  const table = document.getElementById('historyTable');
  const emptyState = document.getElementById('historyEmpty');
  const countLabel = document.getElementById('historyCount');

  if (searchInput && statusFilter && table) {
    const rows = Array.from(table.querySelectorAll('tbody tr'));

    function filterHistory() {
      const searchValue = searchInput.value.trim().toLowerCase();
      const selectedStatus = statusFilter.value;
      let visibleCount = 0;

      rows.forEach(row => {
        const matchesSearch = (row.dataset.search || '').includes(searchValue);
        const matchesStatus = selectedStatus === 'all' || row.dataset.status === selectedStatus;
        const visible = matchesSearch && matchesStatus;

        row.hidden = !visible;
        if (visible) visibleCount++;
      });

      emptyState?.classList.toggle('d-none', visibleCount !== 0);
      if (countLabel) countLabel.textContent = 'Showing ' + visibleCount + ' of ' + rows.length + ' records';
    }

    searchInput.addEventListener('input', filterHistory);
    statusFilter.addEventListener('change', filterHistory);
    filterHistory();
  }
});
