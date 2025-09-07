# ILoveWaves Chrome Extension 🌊

Transform any website's background into beautiful animated color waves! ILoveWaves is a Chrome extension that replaces boring static backgrounds with smooth, customizable wave animations.

## Features

### Free Tier ✨

- **5 Custom Colors**: Create your own unique color combinations
- **4 Preset Themes**: Sunset, Ocean, Forest, and Cosmic themes
- **3 Speed Options**: Slow (20s), Medium (12s), Fast (6s) animations
- **3 Animation Styles**: Horizontal, Diagonal, and Radial wave patterns
- **Per-Website Settings**: Enable/disable waves for specific domains
- **Live Preview**: See changes instantly in the popup
- **Performance Optimized**: Animations pause when tab is inactive

### Premium Features 🚀 (Coming Soon)

- Save custom themes for later use
- Advanced wave patterns and effects
- Color synchronization across devices
- Export/import settings
- Priority support

## Installation

### From Chrome Web Store (Recommended)

_Coming soon - extension pending review_

### Manual Installation (Developer Mode)

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The ILoveWaves icon should appear in your toolbar

## Usage

1. **Click the ILoveWaves icon** in your browser toolbar
2. **Toggle waves on/off** for the current website
3. **Choose a preset theme** or customize your own colors
4. **Adjust speed and style** to your preference
5. **Enjoy beautiful animated backgrounds!**

## Technical Details

### File Structure

```
ILoveWaves/
├── manifest.json          # Extension configuration
├── popup.html             # Popup interface
├── popup.css              # Popup styling
├── popup.js               # Popup logic
├── content.js             # Background injection script
├── disco.css              # Wave animations
├── background.js          # Service worker
├── icons/                 # Extension icons
└── README.md              # This file
```

### How It Works

- **Content Script**: Injects wave backgrounds using CSS gradients
- **Popup Interface**: Modern glassmorphic UI for settings
- **Local Storage**: Saves preferences per website domain
- **CSS Animations**: Smooth 60fps animations using background-position
- **Performance**: Pauses animations when tabs are inactive

### Browser Compatibility

- Chrome 88+ (Manifest V3)
- Microsoft Edge 88+
- Other Chromium-based browsers

## Development

### Building from Source

```bash
# Clone the repository
git clone https://github.com/yourusername/ILoveWaves.git
cd ILoveWaves

# Load in Chrome
# 1. Go to chrome://extensions/
# 2. Enable Developer mode
# 3. Click "Load unpacked"
# 4. Select this folder
```

### Code Quality

- Well-commented, maintainable code
- Error handling for edge cases
- Cross-browser compatibility
- Security best practices
- Performance optimizations

## Troubleshooting

### Waves Not Showing?

- Make sure the extension is enabled for the current site
- Check that the website allows content injection
- Try refreshing the page after enabling waves

### Performance Issues?

- Use slower animation speeds for better performance
- Waves automatically pause when tab is inactive
- Some complex websites may have compatibility issues

### Settings Not Saving?

- Check Chrome's storage permissions
- Try disabling and re-enabling the extension
- Clear extension data if issues persist

## Privacy & Security

- **No Data Collection**: Extension works entirely offline
- **Local Storage Only**: Settings saved locally on your device
- **No Network Requests**: No data sent to external servers
- **Open Source**: Full code available for review

## Contributing

We welcome contributions! Please feel free to:

- Report bugs
- Suggest new features
- Submit pull requests
- Improve documentation

## License

MIT License - feel free to use and modify as needed.

## Support

- **Issues**: Report on GitHub
- **Features**: Request via GitHub issues
- **Contact**: [Your contact information]

## Changelog

### v1.0.0 (Current)

- Initial release
- 5 custom colors support
- 4 preset themes
- 3 speed options
- 3 animation styles
- Per-website settings
- Live preview
- Performance optimizations

---

**Made with ❤️ for beautiful web experiences**

Enjoy transforming the web with ILoveWaves! 🌊✨
