// ILoveWaves Popup JavaScript
class ILoveWavesPopup {
  constructor() {
    this.currentDomain = "";
    this.settings = {
      enabled: false,
      colors: ["#ff6b6b", "#4ecdc4", "#45b7d1", "#f39c12", "#e74c3c"],
      speed: "medium",
      style: "horizontal",
      theme: "custom",
    };

    this.presetThemes = {
      sunset: ["#ff6b6b", "#ff8e53", "#c44569", "#ff7675", "#fd79a8"],
      ocean: ["#74b9ff", "#0984e3", "#2d3436", "#00cec9", "#55a3ff"],
      forest: ["#00b894", "#00cec9", "#fdcb6e", "#81ecec", "#55a3ff"],
      cosmic: ["#a29bfe", "#fd79a8", "#e84393", "#6c5ce7", "#fdcb6e"],
    };

    this.init();
  }

  async init() {
    await this.getCurrentDomain();
    await this.loadSettings();
    this.setupEventListeners();
    this.updateUI();
    this.updatePreview();
  }

  async getCurrentDomain() {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (tab?.url) {
        const url = new URL(tab.url);
        this.currentDomain = url.hostname;
        document.getElementById("current-domain").textContent =
          this.currentDomain;
      }
    } catch (error) {
      console.error("Error getting current domain:", error);
      this.currentDomain = "unknown";
      document.getElementById("current-domain").textContent = "Unknown site";
    }
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.local.get([this.currentDomain]);
      if (result[this.currentDomain]) {
        this.settings = { ...this.settings, ...result[this.currentDomain] };
      }
    } catch (error) {
      console.error("Error loading settings:", error);
    }
  }

  async saveSettings() {
    try {
      await chrome.storage.local.set({
        [this.currentDomain]: this.settings,
      });
    } catch (error) {
      console.error("Error saving settings:", error);
    }
  }

  setupEventListeners() {
    // Main toggle
    const enableToggle = document.getElementById("enable-waves");
    enableToggle.addEventListener("change", (e) => {
      this.settings.enabled = e.target.checked;
      this.updateUI();
      this.saveAndApply();
    });

    // Theme buttons
    document.querySelectorAll(".theme-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const theme = btn.dataset.theme;
        this.applyTheme(theme);
      });
    });

    // Color pickers
    document.querySelectorAll(".color-picker").forEach((picker, index) => {
      picker.addEventListener("input", (e) => {
        this.settings.colors[index] = e.target.value;
        this.settings.theme = "custom";
        this.updateHexInputs();
        this.updatePreview();
        this.saveAndApply();
      });
    });

    // Hex inputs
    document.querySelectorAll(".hex-input").forEach((input) => {
      input.addEventListener("input", (e) => {
        const colorIndex = parseInt(e.target.dataset.color) - 1;
        const value = e.target.value;

        if (this.isValidHex(value)) {
          this.settings.colors[colorIndex] = value;
          this.settings.theme = "custom";
          document.getElementById(`color${colorIndex + 1}`).value = value;
          this.updatePreview();
          this.saveAndApply();
        }
      });

      input.addEventListener("blur", (e) => {
        const colorIndex = parseInt(e.target.dataset.color) - 1;
        e.target.value = this.settings.colors[colorIndex];
      });
    });

    // Speed control
    document.getElementById("wave-speed").addEventListener("change", (e) => {
      this.settings.speed = e.target.value;
      this.updatePreview();
      this.saveAndApply();
    });

    // Style control
    document.getElementById("wave-style").addEventListener("change", (e) => {
      this.settings.style = e.target.value;
      this.updatePreview();
      this.saveAndApply();
    });

    // Upgrade button (placeholder)
    document.querySelector(".upgrade-btn").addEventListener("click", () => {
      // Placeholder for premium upgrade
      alert("Premium features coming soon! 🚀");
    });
  }

  applyTheme(themeName) {
    if (this.presetThemes[themeName]) {
      this.settings.colors = [...this.presetThemes[themeName]];
      this.settings.theme = themeName;
      this.updateColorPickers();
      this.updateHexInputs();
      this.updateThemeSelection();
      this.updatePreview();
      this.saveAndApply();
    }
  }

  updateUI() {
    const enableToggle = document.getElementById("enable-waves");
    const statusText = document.getElementById("status-text");
    const settingsPanel = document.getElementById("settings-panel");
    const previewSection = document.getElementById("preview-section");

    enableToggle.checked = this.settings.enabled;
    statusText.textContent = this.settings.enabled ? "Enabled" : "Disabled";

    if (this.settings.enabled) {
      settingsPanel.classList.add("active");
      previewSection.classList.add("active");
    } else {
      settingsPanel.classList.remove("active");
      previewSection.classList.remove("active");
    }

    this.updateColorPickers();
    this.updateHexInputs();
    this.updateControls();
    this.updateThemeSelection();
  }

  updateColorPickers() {
    this.settings.colors.forEach((color, index) => {
      const picker = document.getElementById(`color${index + 1}`);
      if (picker) picker.value = color;
    });
  }

  updateHexInputs() {
    this.settings.colors.forEach((color, index) => {
      const input = document.querySelector(`[data-color="${index + 1}"]`);
      if (input) input.value = color.toUpperCase();
    });
  }

  updateControls() {
    document.getElementById("wave-speed").value = this.settings.speed;
    document.getElementById("wave-style").value = this.settings.style;
  }

  updateThemeSelection() {
    document.querySelectorAll(".theme-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.theme === this.settings.theme);
    });
  }

  updatePreview() {
    const preview = document.getElementById("preview-waves");
    if (!preview) return;

    const gradient = this.generateGradient();
    const animation = this.getAnimationName();
    const duration = this.getAnimationDuration();

    preview.style.background = gradient;
    preview.style.backgroundSize = "200% 200%";
    preview.style.animation = `${animation} ${duration} infinite alternate ease-in-out`;
  }

  generateGradient() {
    const colors = this.settings.colors.join(", ");

    switch (this.settings.style) {
      case "diagonal":
        return `linear-gradient(-45deg, ${colors})`;
      case "radial":
        return `radial-gradient(circle, ${colors})`;
      default:
        return `linear-gradient(45deg, ${colors})`;
    }
  }

  getAnimationName() {
    switch (this.settings.style) {
      case "diagonal":
        return "wave-diagonal";
      case "radial":
        return "wave-radial";
      default:
        return "wave-horizontal";
    }
  }

  getAnimationDuration() {
    switch (this.settings.speed) {
      case "slow":
        return "20s";
      case "fast":
        return "6s";
      default:
        return "12s";
    }
  }

  async saveAndApply() {
    await this.saveSettings();
    await this.sendSettingsToContent();
  }

  async sendSettingsToContent() {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (tab?.id) {
        const response = await chrome.tabs.sendMessage(tab.id, {
          action: "updateWaves",
          settings: this.settings,
        });

        if (!response?.success) {
          console.warn("ILoveWaves: Content script may not be responding");
          // Try to inject content script if it's not responding
          await this.ensureContentScriptLoaded(tab.id);
        }
      }
    } catch (error) {
      console.error("Error sending settings to content script:", error);
      // Show user-friendly error message
      this.showErrorMessage("Unable to apply waves. Try refreshing the page.");
    }
  }

  async ensureContentScriptLoaded(tabId) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ["content.js"],
      });

      // Try sending settings again after injection
      setTimeout(async () => {
        await chrome.tabs.sendMessage(tabId, {
          action: "updateWaves",
          settings: this.settings,
        });
      }, 500);
    } catch (error) {
      console.error("Failed to inject content script:", error);
    }
  }

  showErrorMessage(message) {
    // You could add a toast notification or error display in the popup
    console.error("ILoveWaves Error:", message);
  }

  isValidHex(hex) {
    const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;
    return hexRegex.test(hex);
  }
}

// Initialize popup when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  new ILoveWavesPopup();
});

// Add smooth animations to elements
document.addEventListener("DOMContentLoaded", () => {
  const animatedElements = document.querySelectorAll(
    ".section, .theme-btn, .color-input-wrapper"
  );
  animatedElements.forEach((el, index) => {
    el.style.animationDelay = `${index * 0.05}s`;
    el.classList.add("fade-in");
  });
});
