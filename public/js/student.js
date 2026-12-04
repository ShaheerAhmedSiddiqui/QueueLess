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


// Service directory search and availability filter.
document.addEventListener('DOMContentLoaded', () => {
  const serviceSearch = document.getElementById('serviceSearch');
  const serviceFilter = document.getElementById('serviceFilter');
  const serviceGrid = document.getElementById('serviceGrid');
  const noServices = document.getElementById('noServices');

  if (serviceSearch && serviceFilter && serviceGrid) {
    const cards = Array.from(serviceGrid.querySelectorAll('.service-grid-item'));

    function filterServices() {
      const query = serviceSearch.value.trim().toLowerCase();
      const availability = serviceFilter.value;
      let visibleCount = 0;

      cards.forEach(card => {
        const matchesName = (card.dataset.name || '').includes(query);
        const matchesAvailability =
          availability === 'all' || card.dataset.status === availability;
        const visible = matchesName && matchesAvailability;

        card.hidden = !visible;
        if (visible) visibleCount++;
      });

      noServices?.classList.toggle('d-none', visibleCount !== 0);
    }

    serviceSearch.addEventListener('input', filterServices);
    serviceFilter.addEventListener('change', filterServices);
    filterServices();
  }
});

// Queue history tabs and search.
document.addEventListener('DOMContentLoaded', () => {
  const table = document.getElementById('queuesTable');
  const searchInput = document.getElementById('queueSearch');
  const tabs = Array.from(document.querySelectorAll('[data-queue-filter]'));
  const emptyState = document.getElementById('queuesEmpty');

  if (!table || !tabs.length) return;

  const rows = Array.from(table.querySelectorAll('tbody tr'));
  let activeFilter = 'all';

  function filterQueues() {
    const query = (searchInput?.value || '').trim().toLowerCase();
    let visibleCount = 0;

    rows.forEach(row => {
      const matchesTab = activeFilter === 'all' || row.dataset.state === activeFilter;
      const matchesSearch = (row.dataset.search || '').includes(query);
      const visible = matchesTab && matchesSearch;

      row.hidden = !visible;
      if (visible) visibleCount++;
    });

    tabs.forEach(tab => tab.classList.toggle(
      'active',
      tab.dataset.queueFilter === activeFilter
    ));
    emptyState?.classList.toggle('d-none', visibleCount !== 0);
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      activeFilter = tab.dataset.queueFilter || 'all';
      filterQueues();
    });
  });

  searchInput?.addEventListener('input', filterQueues);
  filterQueues();
});
