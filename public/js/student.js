document.addEventListener('DOMContentLoaded', () => {
  const joinButtons = document.querySelectorAll('[data-join-service]');
  const modalElement = document.getElementById('joinQueueModal');
  const serviceNameElement = document.getElementById('selectedServiceName');
  const serviceIdInput = document.getElementById('selectedServiceId');

  if (modalElement && serviceNameElement && serviceIdInput) {
    joinButtons.forEach(button => {
      button.addEventListener('click', () => {
        serviceNameElement.textContent = button.dataset.serviceName || '';
        const rawServiceId = String(button.dataset.joinService || '').trim();
        serviceIdInput.value = rawServiceId.replace(/^(['"])(.*)\1$/, '$2').trim();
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


// Refresh an authenticated student's queue tracker without reloading the page.
document.addEventListener('DOMContentLoaded', () => {
  const tracker = document.querySelector('[data-queue-tracker]');
  if (!tracker) return;

  const endpoint = tracker.dataset.endpoint;
  const statusBadge = document.getElementById('queueStatusBadge');
  const updateText = document.getElementById('queueLastUpdated');
  let requestInProgress = false;
  let pollTimer = null;

  const setText = (id, value) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  };

  async function refreshQueue() {
    if (requestInProgress) return;
    requestInProgress = true;
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success || !payload.queue) {
        throw new Error(payload.message || 'Queue progress could not be refreshed.');
      }

      const queue = payload.queue;
      const status = String(queue.status || 'UNKNOWN').toUpperCase();
      setText('queueStatusLabel', status.replace(/_/g, ' '));
      setText('queuePosition', queue.position == null ? '—' : queue.position);
      setText('queueAhead', queue.ahead == null ? '—' : queue.ahead);
      setText('queueNowServing', queue.nowServingTokens || 'No token called yet');
      setText('queueNextToken', queue.nextTokenNumber || '—');

      if (['CALLED', 'SERVING'].includes(status)) {
        setText('queueEstimatedWait', 'In progress');
        setText('queueEstimateNote', 'Your token has been called');
      } else if (['COMPLETED', 'CANCELLED', 'SKIPPED'].includes(status)) {
        setText('queueEstimatedWait', 'No wait remaining');
        setText('queueEstimateNote', 'This token is no longer active');
      } else if (queue.estimatedWaitMinutes == null) {
        setText('queueEstimatedWait', 'Not enough data');
        setText('queueEstimateNote', 'Based on recent completed requests');
      } else if (queue.estimatedWaitMinutes === 0) {
        setText('queueEstimatedWait', 'Ready to be called');
        setText('queueEstimateNote', 'Your token is next in line');
      } else {
        setText('queueEstimatedWait', '~' + queue.estimatedWaitMinutes + ' min');
        setText('queueEstimateNote', 'Approximate service estimate');
      }

      if (statusBadge) {
        statusBadge.className = 'status-badge status-' + status.toLowerCase();
      }
      if (updateText) {
        updateText.textContent = 'Updated ' + new Date(queue.updatedAt || Date.now()).toLocaleTimeString('en-PK', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', hour12: true });
      }
      if (!['WAITING', 'CALLED', 'SERVING'].includes(status) && pollTimer) {
        window.clearInterval(pollTimer);
      }
    } catch (error) {
      if (updateText) updateText.textContent = 'Refresh unavailable';
    } finally {
      requestInProgress = false;
    }
  }

  refreshQueue();
  pollTimer = window.setInterval(refreshQueue, 15000);
});
