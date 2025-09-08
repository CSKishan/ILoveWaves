// ILoveWaves Content Script
class ILoveWavesContent {
  constructor() {
    this.isActive = false;
    this.currentSettings = null;
    this.waveElement = null;
    this.originalBodyStyle = null;
    this.originalYtdAppStyle = null;
    this.originalFrostedGlassStyle = null;
    this.originalMastheadStyle = null;
    this.domain = window.location.hostname;
    this.isYouTube = this.domain.includes("youtube.com");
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

    // Set up YouTube-specific observers if we're on YouTube
    if (this.isYouTube) {
      this.setupYouTubeObserver();
    }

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

    // Delete YouTube element if we're on YouTube
    if (this.isYouTube) {
      this.waitAndDeleteYouTubeElement();
    }

    console.log("ILoveWaves: Waves enabled for", this.domain);
  }

  disableWaves() {
    this.removeWaveElement();
    this.restoreOriginalStyles();
    this.isActive = false;

    // Disconnect YouTube observer if it exists
    if (this.youtubeObserver) {
      this.youtubeObserver.disconnect();
      this.youtubeObserver = null;
    }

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

    // Backup YouTube's ytd-app element styles if we're on YouTube
    if (this.isYouTube) {
      const ytdApp = document.querySelector("ytd-app");
      if (ytdApp) {
        this.originalYtdAppStyle = {
          background: ytdApp.style.background,
          backgroundColor: ytdApp.style.backgroundColor,
          backgroundImage: ytdApp.style.backgroundImage,
          backgroundSize: ytdApp.style.backgroundSize,
          backgroundPosition: ytdApp.style.backgroundPosition,
          backgroundRepeat: ytdApp.style.backgroundRepeat,
          backgroundAttachment: ytdApp.style.backgroundAttachment,
        };
      }

      // Backup YouTube's frosted glass element styles
      const frostedGlass = document.querySelector(
        "#frosted-glass.with-chipbar.ytd-app"
      );
      if (frostedGlass) {
        this.originalFrostedGlassStyle = {
          background: frostedGlass.style.background,
          backgroundColor: frostedGlass.style.backgroundColor,
          backgroundImage: frostedGlass.style.backgroundImage,
          backgroundSize: frostedGlass.style.backgroundSize,
          backgroundPosition: frostedGlass.style.backgroundPosition,
          backgroundRepeat: frostedGlass.style.backgroundRepeat,
          backgroundAttachment: frostedGlass.style.backgroundAttachment,
        };
      }

      // Backup YouTube's masthead background element styles
      const masthead = document.querySelector("#background.ytd-masthead");
      if (masthead) {
        this.originalMastheadStyle = {
          background: masthead.style.background,
          backgroundColor: masthead.style.backgroundColor,
          backgroundImage: masthead.style.backgroundImage,
          backgroundSize: masthead.style.backgroundSize,
          backgroundPosition: masthead.style.backgroundPosition,
          backgroundRepeat: masthead.style.backgroundRepeat,
          backgroundAttachment: masthead.style.backgroundAttachment,
        };
      }
    }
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

    // Restore YouTube's ytd-app element styles if we're on YouTube
    if (this.isYouTube && this.originalYtdAppStyle) {
      const ytdApp = document.querySelector("ytd-app");
      if (ytdApp) {
        Object.keys(this.originalYtdAppStyle).forEach((property) => {
          if (this.originalYtdAppStyle[property]) {
            ytdApp.style[property] = this.originalYtdAppStyle[property];
          } else {
            ytdApp.style.removeProperty(this.camelToKebab(property));
          }
        });
      }
    }

    // Restore YouTube's frosted glass element styles if we're on YouTube
    if (this.isYouTube && this.originalFrostedGlassStyle) {
      const frostedGlass = document.querySelector(
        "#frosted-glass.with-chipbar.ytd-app"
      );
      if (frostedGlass) {
        Object.keys(this.originalFrostedGlassStyle).forEach((property) => {
          if (this.originalFrostedGlassStyle[property]) {
            frostedGlass.style[property] =
              this.originalFrostedGlassStyle[property];
          } else {
            frostedGlass.style.removeProperty(this.camelToKebab(property));
          }
        });
      }
    }

    // Restore YouTube's masthead background element styles if we're on YouTube
    if (this.isYouTube && this.originalMastheadStyle) {
      const masthead = document.querySelector("#background.ytd-masthead");
      if (masthead) {
        Object.keys(this.originalMastheadStyle).forEach((property) => {
          if (this.originalMastheadStyle[property]) {
            masthead.style[property] = this.originalMastheadStyle[property];
          } else {
            masthead.style.removeProperty(this.camelToKebab(property));
          }
        });
      }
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

    // For YouTube, also make ytd-app element transparent
    if (this.isYouTube) {
      const ytdApp = document.querySelector("ytd-app");
      if (ytdApp) {
        ytdApp.style.setProperty("background", "transparent", "important");
        ytdApp.style.setProperty(
          "background-color",
          "transparent",
          "important"
        );
      }

      // Also make the frosted glass element transparent
      const frostedGlass = document.querySelector(
        "#frosted-glass.with-chipbar.ytd-app"
      );
      if (frostedGlass) {
        frostedGlass.style.setProperty(
          "background",
          "transparent",
          "important"
        );
        frostedGlass.style.setProperty(
          "background-color",
          "transparent",
          "important"
        );
      }

      // Also make the masthead background element transparent
      const masthead = document.querySelector("#background.ytd-masthead");
      if (masthead) {
        masthead.style.setProperty("background", "transparent", "important");
        masthead.style.setProperty(
          "background-color",
          "transparent",
          "important"
        );
      }

      // If elements are not found immediately, wait for them to load
      if (!ytdApp || !frostedGlass || !masthead) {
        this.waitForYtdApp();
      }
    }
  }

  removeWaveElement() {
    const existingElement = document.getElementById("ilove-waves-background");
    if (existingElement) {
      existingElement.remove();
    }
    this.waveElement = null;
  }

  waitForYtdApp() {
    // Wait for ytd-app, frosted glass, and masthead elements to load on YouTube
    let attempts = 0;
    const maxAttempts = 50; // 5 seconds with 100ms intervals

    const checkForYtdElements = () => {
      const ytdApp = document.querySelector("ytd-app");
      const frostedGlass = document.querySelector(
        "#frosted-glass.with-chipbar.ytd-app"
      );
      const masthead = document.querySelector("#background.ytd-masthead");

      if (ytdApp) {
        ytdApp.style.setProperty("background", "transparent", "important");
        ytdApp.style.setProperty(
          "background-color",
          "transparent",
          "important"
        );
        console.log(
          "ILoveWaves: Applied transparent background to ytd-app element"
        );
      }

      if (frostedGlass) {
        frostedGlass.style.setProperty(
          "background",
          "transparent",
          "important"
        );
        frostedGlass.style.setProperty(
          "background-color",
          "transparent",
          "important"
        );
        console.log(
          "ILoveWaves: Applied transparent background to frosted-glass element"
        );
      }

      if (masthead) {
        masthead.style.setProperty("background", "transparent", "important");
        masthead.style.setProperty(
          "background-color",
          "transparent",
          "important"
        );
        console.log(
          "ILoveWaves: Applied transparent background to masthead element"
        );
      }

      // If all elements are found, we're done
      if (ytdApp && frostedGlass && masthead) {
        return;
      }

      attempts++;
      if (attempts < maxAttempts && this.isActive) {
        setTimeout(checkForYtdElements, 100);
      } else if (attempts >= maxAttempts) {
        console.log(
          "ILoveWaves: Some YouTube elements not found after 5 seconds, continuing with available elements"
        );
      }
    };

    // Start checking after a short delay
    setTimeout(checkForYtdElements, 100);
  }

  deleteYouTubeElement() {
    // Delete the specified YouTube element using XPath
    const xpath =
      "/html/body/ytd-app/div[1]/ytd-page-manager/ytd-watch-flexy/div[5]/div/div/div[1]/div[1]/div/div/div";

    const result = document.evaluate(
      xpath,
      document,
      null,
      XPathResult.FIRST_ORDERED_NODE_TYPE,
      null
    );

    const element = result.singleNodeValue;
    if (element) {
      element.remove();
      console.log("ILoveWaves: Deleted YouTube element using XPath");
    } else {
      console.log("ILoveWaves: YouTube element not found for deletion");
    }
  }

  waitAndDeleteYouTubeElement() {
    // Wait for the element to load before attempting deletion
    let attempts = 0;
    const maxAttempts = 50; // 5 seconds with 100ms intervals

    const checkAndDelete = () => {
      const xpath =
        "/html/body/ytd-app/div[1]/ytd-page-manager/ytd-watch-flexy/div[5]/div/div/div[1]/div[1]/div/div/div";

      const result = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      );

      const element = result.singleNodeValue;
      if (element) {
        element.remove();
        console.log("ILoveWaves: Deleted YouTube element using XPath");
        return;
      }

      attempts++;
      if (attempts < maxAttempts && this.isActive) {
        setTimeout(checkAndDelete, 100);
      } else if (attempts >= maxAttempts) {
        console.log(
          "ILoveWaves: YouTube element for deletion not found after 5 seconds"
        );
      }
    };

    // Start checking after a short delay
    setTimeout(checkAndDelete, 100);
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

  setupYouTubeObserver() {
    // Watch for YouTube navigation changes and ytd-app element creation
    const observer = new MutationObserver((mutations) => {
      if (this.isActive) {
        const ytdApp = document.querySelector("ytd-app");
        if (ytdApp && !ytdApp.style.background.includes("transparent")) {
          ytdApp.style.setProperty("background", "transparent", "important");
          ytdApp.style.setProperty(
            "background-color",
            "transparent",
            "important"
          );
          console.log(
            "ILoveWaves: Re-applied transparent background to ytd-app after navigation"
          );
        }

        const frostedGlass = document.querySelector(
          "#frosted-glass.with-chipbar.ytd-app"
        );
        if (
          frostedGlass &&
          !frostedGlass.style.background.includes("transparent")
        ) {
          frostedGlass.style.setProperty(
            "background",
            "transparent",
            "important"
          );
          frostedGlass.style.setProperty(
            "background-color",
            "transparent",
            "important"
          );
          console.log(
            "ILoveWaves: Re-applied transparent background to frosted-glass after navigation"
          );
        }

        const masthead = document.querySelector("#background.ytd-masthead");
        if (masthead && !masthead.style.background.includes("transparent")) {
          masthead.style.setProperty("background", "transparent", "important");
          masthead.style.setProperty(
            "background-color",
            "transparent",
            "important"
          );
          console.log(
            "ILoveWaves: Re-applied transparent background to masthead after navigation"
          );
        }

        // Also delete the specified YouTube element after navigation
        this.deleteYouTubeElement();
      }
    });

    // Start observing
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Store the observer so we can disconnect it later if needed
    this.youtubeObserver = observer;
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
