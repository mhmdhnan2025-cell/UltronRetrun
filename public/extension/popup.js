document.addEventListener('DOMContentLoaded', async () => {
  const statusBadge = document.getElementById('statusBadge');
  const statusText = document.getElementById('statusText');
  const totalTabsVal = document.getElementById('totalTabsVal');
  const totalWindowsVal = document.getElementById('totalWindowsVal');
  const activeTabTitle = document.getElementById('activeTabTitle');
  const activeTabUrl = document.getElementById('activeTabUrl');
  const serverUrlInput = document.getElementById('serverUrlInput');
  const saveBtn = document.getElementById('saveBtn');
  const refreshBtn = document.getElementById('refreshBtn');

  function updateUI(response) {
    if (!response) return;

    if (response.connected) {
      statusBadge.className = 'badge connected';
      statusText.textContent = 'Connected';
    } else {
      statusBadge.className = 'badge disconnected';
      statusText.textContent = 'Disconnected';
    }

    if (response.serverUrl) {
      serverUrlInput.value = response.serverUrl;
    }

    if (response.state) {
      totalTabsVal.textContent = response.state.totalTabs || 0;
      totalWindowsVal.textContent = response.state.totalWindows || 0;

      if (response.state.activeTab) {
        activeTabTitle.textContent = response.state.activeTab.title || 'Untitled';
        activeTabUrl.textContent = response.state.activeTab.url || '-';
      } else {
        activeTabTitle.textContent = 'None';
        activeTabUrl.textContent = '-';
      }
    }
  }

  function fetchStatus() {
    chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
      if (chrome.runtime.lastError) {
        statusBadge.className = 'badge disconnected';
        statusText.textContent = 'Error';
        return;
      }
      updateUI(res);
    });
  }

  fetchStatus();
  setInterval(fetchStatus, 2000);

  saveBtn.addEventListener('click', () => {
    const url = serverUrlInput.value.trim();
    if (!url) return;
    saveBtn.textContent = 'Saving...';
    chrome.runtime.sendMessage({ type: 'UPDATE_CONFIG', serverUrl: url }, (res) => {
      setTimeout(() => {
        saveBtn.textContent = 'Saved!';
        setTimeout(() => (saveBtn.textContent = 'Save & Connect'), 1500);
        fetchStatus();
      }, 500);
    });
  });

  refreshBtn.addEventListener('click', () => {
    refreshBtn.textContent = 'Syncing...';
    chrome.runtime.sendMessage({ type: 'MANUAL_REFRESH' }, () => {
      setTimeout(() => {
        refreshBtn.textContent = 'Synced!';
        setTimeout(() => (refreshBtn.textContent = 'Sync Now'), 1000);
        fetchStatus();
      }, 300);
    });
  });
});
