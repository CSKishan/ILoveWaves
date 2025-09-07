// ILoveWaves Content Script
class ILoveWavesContent {
  constructor() {
    this.isActive = false;
    this.currentSettings = null;
    this.waveElement = null;
    this.originalBodyStyle = null;
    this.domain = window.location.hostname;
    this.styleObserver = null;
    this.retryCount = 0;
    this.maxRetries = 3;

    this.init();
  }

  async init() {
    // Load settings for current domain
    await this.loadSettings();

    // Check if CSS is loaded properly
    this.checkCSSLoaded();

    // Listen for messages from popup
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === "updateWaves") {
        this.updateWaves(message.settings);
        sendResponse({ success: true });
      } else if (message.action === "ping") {
        sendResponse({
          success: true,
          active: this.isActive,
          domain: this.domain,
        });
      }
      return true; // Keep the message channel open for async responses
    });

    // Listen for tab visibility changes to pause/resume animations
    document.addEventListener("visibilitychange", () => {
      if (this.waveElement) {
        if (document.hidden) {
          this.pauseAnimations();
        } else {
          this.resumeAnimations();
        }
      }
    });

    // Apply settings if waves are enabled
    if (this.currentSettings?.enabled) {
      this.enableWaves();
    }
  }

  async loadSettings() {
    try {
      const result = await chrome.storage.local.get([this.domain]);
      this.currentSettings = result[this.domain] || {
        enabled: false,
        colors: ["#ff6b6b", "#4ecdc4", "#45b7d1", "#f39c12", "#e74c3c"],
        speed: "medium",
        style: "horizontal",
      };
    } catch (error) {
      console.error("ILoveWaves: Error loading settings:", error);
    }
  }

  updateWaves(newSettings) {
    this.currentSettings = newSettings;

    if (newSettings.enabled) {
      if (!this.isActive) {
        this.enableWaves();
      } else {
        // Waves are already active, just update the styles
        this.applyWaveStyles();
        console.log("ILoveWaves: Updated wave styles for", this.domain);
      }
    } else {
      this.disableWaves();
    }
  }

  enableWaves() {
    if (!this.isActive) {
      this.backupOriginalStyles();
    }

    this.createWaveElement();
    this.applyWaveStyles();
    this.isActive = true;

    console.log("ILoveWaves: Waves enabled for", this.domain);
  }

  disableWaves() {
    this.removeWaveElement();
    this.restoreOriginalStyles();
    this.isActive = false;

    console.log("ILoveWaves: Waves disabled for", this.domain);
  }

  backupOriginalStyles() {
    const body = document.body;
    this.originalBodyStyle = {
      background: body.style.background,
      backgroundColor: body.style.backgroundColor,
      backgroundImage: body.style.backgroundImage,
      backgroundSize: body.style.backgroundSize,
      backgroundPosition: body.style.backgroundPosition,
      backgroundRepeat: body.style.backgroundRepeat,
      backgroundAttachment: body.style.backgroundAttachment,
    };
  }

  restoreOriginalStyles() {
    if (this.originalBodyStyle) {
      const body = document.body;
      Object.keys(this.originalBodyStyle).forEach((property) => {
        if (this.originalBodyStyle[property]) {
          body.style[property] = this.originalBodyStyle[property];
        } else {
          body.style.removeProperty(this.camelToKebab(property));
        }
      });
    }
  }

  createWaveElement() {
    this.removeWaveElement();

    this.waveElement = document.createElement("div");
    this.waveElement.id = "ilove-waves-background";
    this.waveElement.style.cssText = `
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            z-index: -999999 !important;
            pointer-events: none !important;
            opacity: 1 !important;
            transition: opacity 0.5s ease !important;
        `;

    document.body.appendChild(this.waveElement);

    // Force body background to transparent to show our waves
    document.body.style.setProperty("background", "transparent", "important");
    document.body.style.setProperty(
      "background-color",
      "transparent",
      "important"
    );
  }

  removeWaveElement() {
    const existingElement = document.getElementById("ilove-waves-background");
    if (existingElement) {
      existingElement.remove();
    }
    this.waveElement = null;
  }

  applyWaveStyles() {
    if (!this.waveElement || !this.currentSettings) return;

    const gradient = this.generateGradient();
    const animationName = this.getAnimationName();
    const duration = this.getAnimationDuration();

    // Apply gradient background
    this.waveElement.style.background = gradient;
    this.waveElement.style.backgroundSize = "200% 200%";

    // Clear all existing styles and classes
    this.waveElement.style.animation = "none";
    this.waveElement.className = "";

    // Force a reflow to ensure the animation reset takes effect
    this.waveElement.offsetHeight;

    // Apply animation using shorthand property for better compatibility
    const animationValue = `${animationName} ${duration} ease-in-out infinite alternate both`;
    this.waveElement.style.animation = animationValue;

    console.log(`ILoveWaves: Applied animation: ${animationValue}`);
  }

  generateGradient() {
    const colors = this.currentSettings.colors.join(", ");

    switch (this.currentSettings.style) {
      case "diagonal":
        return `linear-gradient(-45deg, ${colors})`;
      case "radial":
        return `radial-gradient(circle at center, ${colors})`;
      default:
        return `linear-gradient(90deg, ${colors})`;
    }
  }

  getAnimationName() {
    switch (this.currentSettings.style) {
      case "diagonal":
        return "ilove-waves-diagonal";
      case "radial":
        return "ilove-waves-radial";
      default:
        return "ilove-waves-horizontal";
    }
  }

  getAnimationDuration() {
    switch (this.currentSettings.speed) {
      case "slow":
        return "20s";
      case "fast":
        return "6s";
      default:
        return "12s";
    }
  }

  pauseAnimations() {
    if (this.waveElement) {
      this.waveElement.style.animationPlayState = "paused";
    }
  }

  resumeAnimations() {
    if (this.waveElement) {
      this.waveElement.style.animationPlayState = "running";
    }
  }

  camelToKebab(str) {
    return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, "$1-$2").toLowerCase();
  }

  checkCSSLoaded() {
    // Check if the keyframes are available
    const testElement = document.createElement("div");
    testElement.style.animation = "ilove-waves-horizontal 1s";
    document.body.appendChild(testElement);

    const computedStyle = window.getComputedStyle(testElement);
    const animationName = computedStyle.animationName;

    document.body.removeChild(testElement);

    if (animationName === "ilove-waves-horizontal") {
      console.log("ILoveWaves: CSS keyframes loaded successfully");
    } else {
      console.error(
        "ILoveWaves: CSS keyframes not found! Animation may not work."
      );
    }
  }
}

// Initialize content script when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    new ILoveWavesContent();
  });
} else {
  new ILoveWavesContent();
}
