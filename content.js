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
    this.youtubeObservers = null;
    this.deletionObserver = null;
    this.retryCount = 0;
    this.maxRetries = 3;

    // Debouncing utilities
    this.debounceTimers = new Map();
    this.throttleTimers = new Map();

    this.init();
  }

  // Debouncing utilities to reduce unnecessary DOM operations
  debounce(key, func, delay = 250) {
    // Clear existing timer for this key
    if (this.debounceTimers.has(key)) {
      clearTimeout(this.debounceTimers.get(key));
    }

    // Set new timer
    const timer = setTimeout(() => {
      this.debounceTimers.delete(key);
      func();
    }, delay);

    this.debounceTimers.set(key, timer);
  }

  throttle(key, func, delay = 100) {
    // If already throttled, ignore this call
    if (this.throttleTimers.has(key)) {
      return false;
    }

    // Execute function and set throttle timer
    func();
    const timer = setTimeout(() => {
      this.throttleTimers.delete(key);
    }, delay);

    this.throttleTimers.set(key, timer);
    return true;
  }

  // Clear all timers when disabling
  clearAllTimers() {
    this.debounceTimers.forEach(timer => clearTimeout(timer));
    this.throttleTimers.forEach(timer => clearTimeout(timer));
    this.debounceTimers.clear();
    this.throttleTimers.clear();
  }

  // Performance optimization: adjust debouncing delays based on system performance
  getOptimizedDelay(baseDelay, operation = 'default') {
    // Check if performance API is available
    if (typeof performance !== 'undefined' && performance.memory) {
      const memoryUsage = performance.memory.usedJSHeapSize / performance.memory.totalJSHeapSize;
      
      // Increase delays on systems with high memory usage
      if (memoryUsage > 0.8) {
        return Math.floor(baseDelay * 1.5);
      } else if (memoryUsage > 0.6) {
        return Math.floor(baseDelay * 1.2);
      }
    }

    // Check for rapid consecutive calls and adapt
    const operationKey = `perf-${operation}`;
    const now = Date.now();
    const lastCall = this.lastCallTimes?.get(operationKey) || 0;
    
    if (!this.lastCallTimes) {
      this.lastCallTimes = new Map();
    }
    
    this.lastCallTimes.set(operationKey, now);
    
    // If calls are very frequent, increase delay
    if (now - lastCall < baseDelay / 2) {
      return Math.floor(baseDelay * 1.3);
    }
    
    return baseDelay;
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

    // Listen for tab visibility changes to pause/resume animations with debouncing
    document.addEventListener("visibilitychange", () => {
      if (this.waveElement) {
        // Debounce visibility changes to handle rapid tab switching
        this.debounce('visibility-change', () => {
          if (document.hidden) {
            this.pauseAnimations();
          } else {
            this.resumeAnimations();
          }
        }, 100);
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

    // Clear all debounce and throttle timers
    this.clearAllTimers();

    // Disconnect all YouTube observers if they exist
    if (this.youtubeObservers) {
      Object.values(this.youtubeObservers).forEach((observer) => {
        if (observer) {
          observer.disconnect();
        }
      });
      this.youtubeObservers = null;
    }

    if (this.deletionObserver) {
      this.deletionObserver.disconnect();
      this.deletionObserver = null;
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
    // Delete problematic YouTube elements using efficient CSS selectors
    // These elements often interfere with custom backgrounds
    const targetSelectors = [
      // Primary target: deep nested div in watch flexy
      "ytd-watch-flexy div:nth-child(5) > div > div > div:first-child > div:first-child > div > div > div",
      // Backup selectors for different YouTube layouts
      "ytd-watch-flexy #cinematics",
      "ytd-watch-flexy .ytp-gradient-top",
      "ytd-watch-flexy .ytp-gradient-bottom",
      // Additional problematic background elements
      "#movie_player .ytp-gradient-top",
      "#movie_player .ytp-gradient-bottom",
      "ytd-watch-flexy .html5-video-container + div",
    ];

    let deletedCount = 0;

    for (const selector of targetSelectors) {
      try {
        const elements = document.querySelectorAll(selector);
        elements.forEach((element) => {
          // Additional check to ensure we're not deleting essential video elements
          if (!this.isEssentialVideoElement(element)) {
            element.remove();
            deletedCount++;
            console.log(
              `ILoveWaves: Deleted YouTube element using selector: ${selector}`
            );
          }
        });
      } catch (error) {
        console.warn(`ILoveWaves: Error with selector ${selector}:`, error);
      }
    }

    if (deletedCount === 0) {
      console.log(
        "ILoveWaves: No YouTube interference elements found for deletion"
      );
    } else {
      console.log(
        `ILoveWaves: Deleted ${deletedCount} YouTube interference elements`
      );
    }
  }

  isEssentialVideoElement(element) {
    // Check if element is essential for video playback
    const essentialClasses = [
      "html5-video-container",
      "video-stream",
      "ytp-chrome-bottom",
      "ytp-chrome-top",
      "ytp-title",
      "ytp-play-button",
      "ytp-controls",
    ];

    const essentialTags = ["video", "audio"];

    // Check if element or its children contain essential video functionality
    if (essentialTags.includes(element.tagName.toLowerCase())) {
      return true;
    }

    if (essentialClasses.some((cls) => element.classList.contains(cls))) {
      return true;
    }

    if (element.querySelector("video, audio")) {
      return true;
    }

    // Check if element has video-related attributes
    if (
      element.hasAttribute("data-layer") ||
      element.hasAttribute("aria-label") ||
      element.getAttribute("role") === "button"
    ) {
      return true;
    }

    return false;
  }

  waitAndDeleteYouTubeElement() {
    // Use debouncing instead of repeated setTimeout for efficiency
    this.debounce('wait-and-delete', () => {
      const hasInterferenceElements = this.checkForInterferenceElements();
      if (hasInterferenceElements) {
        this.deleteYouTubeElement();
      } else {
        // If elements not found, try again with exponential backoff
        this.debounce('retry-delete', () => {
          const hasInterferenceElementsRetry = this.checkForInterferenceElements();
          if (hasInterferenceElementsRetry) {
            this.deleteYouTubeElement();
          }
        }, 500);
      }
    }, 200);
  }

  checkForInterferenceElements() {
    // Quick check for common interference elements using efficient selectors
    const quickCheckSelectors = [
      "ytd-watch-flexy div:nth-child(5)",
      "ytd-watch-flexy #cinematics",
      "#movie_player .ytp-gradient-top",
      "#movie_player .ytp-gradient-bottom",
    ];

    return quickCheckSelectors.some((selector) => {
      try {
        return document.querySelector(selector) !== null;
      } catch (error) {
        return false;
      }
    });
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
    // Setup multiple specific observers for YouTube navigation events
    this.setupNavigationListeners();
    this.setupSpecificElementObservers();
    this.setupYouTubeElementDeletion();
  }

  setupNavigationListeners() {
    // Listen for YouTube's custom navigation events with debouncing
    window.addEventListener("yt-navigate-start", () => {
      console.log("ILoveWaves: YouTube navigation started");
      if (this.isActive) {
        // Debounce style reapplication to avoid multiple rapid calls
        this.debounce('nav-start-styles', () => this.reapplyYouTubeStyles(), 150);
      }
    });

    window.addEventListener("yt-navigate-finish", () => {
      console.log("ILoveWaves: YouTube navigation finished");
      if (this.isActive) {
        // Debounce to handle rapid navigation events
        this.debounce('nav-finish', () => {
          this.reapplyYouTubeStyles();
          this.deleteYouTubeElement();
        }, 200);
      }
    });

    // Listen for popstate events (browser back/forward)
    window.addEventListener("popstate", () => {
      console.log("ILoveWaves: Popstate event detected");
      if (this.isActive) {
        // Debounce popstate to handle rapid back/forward clicks
        this.debounce('popstate', () => {
          this.reapplyYouTubeStyles();
          this.deleteYouTubeElement();
        }, 250);
      }
    });

    // Listen for YouTube page data updates
    window.addEventListener("yt-page-data-updated", () => {
      console.log("ILoveWaves: YouTube page data updated");
      if (this.isActive) {
        // Debounce page data updates
        this.debounce('page-data-update', () => {
          this.reapplyYouTubeStyles();
          this.deleteYouTubeElement();
        }, 200);
      }
    });
  }

  setupSpecificElementObservers() {
    // Observer specifically for ytd-app element with throttling
    const ytdAppObserver = new MutationObserver((mutations) => {
      if (!this.isActive) return;

      // Throttle mutations to avoid excessive DOM operations
      this.throttle('ytd-app-mutations', () => {
        mutations.forEach((mutation) => {
          if (
            mutation.type === "attributes" &&
            (mutation.attributeName === "style" ||
              mutation.attributeName === "class")
          ) {
            const ytdApp = mutation.target;
            if (ytdApp && !ytdApp.style.background.includes("transparent")) {
              ytdApp.style.setProperty("background", "transparent", "important");
              ytdApp.style.setProperty(
                "background-color",
                "transparent",
                "important"
              );
              console.log(
                "ILoveWaves: Re-applied transparent background to ytd-app"
              );
            }
          }
        });
      }, 50);
    });

    // Observer for frosted glass element with throttling
    const frostedGlassObserver = new MutationObserver((mutations) => {
      if (!this.isActive) return;

      this.throttle('frosted-glass-mutations', () => {
        mutations.forEach((mutation) => {
          if (
            mutation.type === "attributes" &&
            (mutation.attributeName === "style" ||
              mutation.attributeName === "class")
          ) {
            const frostedGlass = mutation.target;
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
                "ILoveWaves: Re-applied transparent background to frosted-glass"
              );
            }
          }
        });
      }, 50);
    });

    // Observer for masthead element with throttling
    const mastheadObserver = new MutationObserver((mutations) => {
      if (!this.isActive) return;

      this.throttle('masthead-mutations', () => {
        mutations.forEach((mutation) => {
          if (
            mutation.type === "attributes" &&
            (mutation.attributeName === "style" ||
              mutation.attributeName === "class")
          ) {
            const masthead = mutation.target;
            if (masthead && !masthead.style.background.includes("transparent")) {
              masthead.style.setProperty(
                "background",
                "transparent",
                "important"
              );
              masthead.style.setProperty(
                "background-color",
                "transparent",
                "important"
              );
              console.log(
                "ILoveWaves: Re-applied transparent background to masthead"
              );
            }
          }
        });
      }, 50);
    });

    // Wait for elements to exist and then attach observers
    this.waitForElementAndObserve("ytd-app", ytdAppObserver);
    this.waitForElementAndObserve(
      "#frosted-glass.with-chipbar.ytd-app",
      frostedGlassObserver
    );
    this.waitForElementAndObserve("#background.ytd-masthead", mastheadObserver);

    // Store observers for cleanup
    this.youtubeObservers = {
      ytdApp: ytdAppObserver,
      frostedGlass: frostedGlassObserver,
      masthead: mastheadObserver,
    };
  }

  setupYouTubeElementDeletion() {
    // Specific observer for YouTube interference elements with debouncing
    const deletionTargetObserver = new MutationObserver((mutations) => {
      if (!this.isActive) return;

      // Debounce element deletion to avoid rapid successive deletions
      this.debounce('element-deletion', () => {
        mutations.forEach((mutation) => {
          if (mutation.type === "childList" && mutation.addedNodes.length > 0) {
            // Check if interference elements were added using efficient selectors
            const hasNewInterference = this.checkForNewInterferenceElements(
              mutation.addedNodes
            );

            if (hasNewInterference) {
              this.deleteYouTubeElement();
            }
          }
        });
      }, 150);
    });

    // Observe the watch page container for new interference elements
    const watchPageContainer = document.querySelector("ytd-watch-flexy");
    if (watchPageContainer) {
      deletionTargetObserver.observe(watchPageContainer, {
        childList: true,
        subtree: true,
      });
    } else {
      // If container doesn't exist yet, wait for it
      this.waitForElementAndObserve("ytd-watch-flexy", deletionTargetObserver, {
        childList: true,
        subtree: true,
      });
    }

    this.deletionObserver = deletionTargetObserver;
  }

  checkForNewInterferenceElements(addedNodes) {
    // Check if any of the newly added nodes are interference elements
    const interferenceSelectors = [
      "div:nth-child(5)",
      '[id="cinematics"]',
      ".ytp-gradient-top",
      ".ytp-gradient-bottom",
    ];

    for (const node of addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        // Check if the node itself matches
        if (
          interferenceSelectors.some((selector) => {
            try {
              return node.matches && node.matches(selector);
            } catch (e) {
              return false;
            }
          })
        ) {
          return true;
        }

        // Check if the node contains interference elements
        if (
          interferenceSelectors.some((selector) => {
            try {
              return node.querySelector && node.querySelector(selector);
            } catch (e) {
              return false;
            }
          })
        ) {
          return true;
        }
      }
    }

    return false;
  }

  waitForElementAndObserve(
    selector,
    observer,
    options = { attributes: true, attributeFilter: ["style", "class"] }
  ) {
    const element = document.querySelector(selector);
    if (element) {
      observer.observe(element, options);
      console.log(`ILoveWaves: Started observing ${selector}`);
    } else {
      // Wait for element to appear
      const waitObserver = new MutationObserver((mutations) => {
        const element = document.querySelector(selector);
        if (element) {
          observer.observe(element, options);
          console.log(
            `ILoveWaves: Started observing ${selector} after waiting`
          );
          waitObserver.disconnect();
        }
      });

      waitObserver.observe(document.body, {
        childList: true,
        subtree: true,
      });

      // Clean up wait observer after 10 seconds
      setTimeout(() => {
        waitObserver.disconnect();
      }, 10000);
    }
  }

  reapplyYouTubeStyles() {
    const ytdApp = document.querySelector("ytd-app");
    if (ytdApp && !ytdApp.style.background.includes("transparent")) {
      ytdApp.style.setProperty("background", "transparent", "important");
      ytdApp.style.setProperty("background-color", "transparent", "important");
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
      frostedGlass.style.setProperty("background", "transparent", "important");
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
