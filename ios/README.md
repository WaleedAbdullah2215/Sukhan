# Sukhan for iPhone

This companion app installs a WidgetKit extension for iOS 17 and later. The small Home Screen widget has a daily Urdu word. The wide Home Screen widget is named Through My Eyes on its face and opens the private reading room. The circular and rectangular Lock Screen widgets provide a discreet way to open Sukhan. The widget timeline contains vocabulary only. It has no access to private letters, names, replies, or credentials.

## Install from Xcode

1. Install Xcode with an iOS SDK.
2. Open the included `Sukhan.xcodeproj`. If you change `project.yml`, regenerate the project using `xcodegen generate` from this directory.
3. Select both targets under Signing & Capabilities. Choose your Apple development team and set unique bundle identifiers if required. Keep the widget identifier prefixed with the app identifier.
4. Select the **Sukhan** scheme and run on your iPhone. You may need to enable Developer Mode and trust the development profile.
5. Open the installed app, enter the HTTPS URL of the running Sukhan deployment, and open the reading room. Sign in there using the access key for your profile.
6. On the Home Screen, touch and hold an empty area and choose **Edit → Add Widget → Sukhan**. For the Lock Screen, touch and hold the screen, choose **Customize → Lock Screen → Add Widgets**, then select Sukhan. On the Home Screen, swipe to the medium preview for the wide layout.

Tapping the widget opens the companion app and hands off to the browser reading room. The optional daily reminder is local to your phone. Set a time and optional quiet hours in the companion app. A reminder is paused if the selected time conflicts with quiet hours. It displays a generic reading prompt at that time and opens the reading room when tapped. Delivery and availability of a particular letter are handled by the web app.

The Swift files were syntax-checked with the command-line compiler. Building, signing, device rendering, and widget or notification installation require an Xcode host.


A free Apple Personal Team supports on-device testing in Xcode. Apple expires its free provisioning profiles after seven days, so the test build must be reinstalled periodically. Safari’s **Add to Home Screen** is a free web shortcut and does not install a native widget.
