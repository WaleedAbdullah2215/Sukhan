import SwiftUI
import UserNotifications
import UIKit

@main
struct SukhanApp: App {
    @UIApplicationDelegateAdaptor(ReminderDelegate.self) private var delegate

    var body: some Scene {
        WindowGroup { ReadingRoomSettings().environmentObject(delegate) }
    }
}

struct ReadingRoomSettings: View {
    @Environment(\.openURL) private var openURL
    @EnvironmentObject private var reminderDelegate: ReminderDelegate
    @AppStorage("readingRoomURL") private var roomURL = ""
    @AppStorage("reminderMinutes") private var reminderMinutes = 18 * 60
    @AppStorage("remindersEnabled") private var remindersEnabled = false
    @AppStorage("quietHours") private var quietHours = false
    @AppStorage("quietStart") private var quietStart = 22 * 60
    @AppStorage("quietEnd") private var quietEnd = 8 * 60
    @State private var status = ""
    private let notificationID = "sukhan-daily-reading"

    private var destination: URL? {
        guard var parts = URLComponents(string: roomURL.trimmingCharacters(in: .whitespacesAndNewlines)),
              parts.scheme?.lowercased() == "https", parts.host?.isEmpty == false,
              parts.user == nil, parts.password == nil else { return nil }
        parts.fragment = "our-sukhan"
        parts.query = nil
        return parts.url
    }

    private func timeBinding(_ value: Binding<Int>) -> Binding<Date> {
        Binding {
            let minutes = value.wrappedValue
            return Calendar.current.date(bySettingHour: minutes / 60, minute: minutes % 60,
                                         second: 0, of: Date()) ?? Date()
        } set: { date in
            let parts = Calendar.current.dateComponents([.hour, .minute], from: date)
            value.wrappedValue = (parts.hour ?? 18) * 60 + (parts.minute ?? 0)
        }
    }

    private var reminderInQuietHours: Bool {
        guard quietHours, quietStart != quietEnd else { return false }
        if quietStart < quietEnd { return reminderMinutes >= quietStart && reminderMinutes < quietEnd }
        return reminderMinutes >= quietStart || reminderMinutes < quietEnd
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Label("A small page for every day", systemImage: "envelope.fill")
                        .font(.system(.title3, design: .serif))
                        .foregroundStyle(Color(red: 0.55, green: 0.28, blue: 0.39))
                    TextField("https://your-sukhan-host", text: $roomURL)
                        .keyboardType(.URL)
                        .textContentType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    Button("Open reading room", action: openRoom)
                        .disabled(destination == nil)
                } header: {
                    Text("Reading room")
                } footer: {
                    Text("Enter the HTTPS address of your Sukhan deployment. The widget opens this address in your browser.")
                }

                Section {
                    DatePicker("Reading time", selection: timeBinding($reminderMinutes), displayedComponents: .hourAndMinute)
                    Toggle("Quiet hours", isOn: $quietHours)
                    if quietHours {
                        DatePicker("Quiet hours start", selection: timeBinding($quietStart), displayedComponents: .hourAndMinute)
                        DatePicker("Quiet hours end", selection: timeBinding($quietEnd), displayedComponents: .hourAndMinute)
                    }
                    Button(remindersEnabled ? "Update daily reminder" : "Enable daily reminder") {
                        Task { await scheduleReminder() }
                    }
                    if remindersEnabled {
                        Button("Turn off reminder", role: .destructive) {
                            UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [notificationID])
                            remindersEnabled = false
                            status = "Daily reminder turned off."
                        }
                    }
                    if !status.isEmpty { Text(status).font(.footnote) }
                } header: {
                    Text("Daily reminder")
                } footer: {
                    Text("One optional reminder each day at the time you choose. Previews show a generic reading prompt.")
                }
                Section("Widgets") {
                    Text("Add Sukhan from the Home Screen or Lock Screen widget gallery. Your private notes stay in the reading room.")
                }
            }
            .navigationTitle("Sukhan")
        }
        .onOpenURL { url in
            if url.scheme == "sukhan-reader", url.host == "room" { openRoom() }
        }
        .task {
            remindersEnabled = await UNUserNotificationCenter.current().pendingNotificationRequests()
                .contains { $0.identifier == notificationID }
        }
        .onChange(of: reminderDelegate.openRequested, initial: true) { _, requested in
            if requested {
                reminderDelegate.openRequested = false
                openRoom()
            }
        }
        .onChange(of: reminderInQuietHours) { _, overlaps in
            if overlaps && remindersEnabled {
                UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [notificationID])
                remindersEnabled = false
                status = "Reminder paused. Choose a time outside quiet hours."
            }
        }
    }

    private func openRoom() {
        if let destination { openURL(destination) }
        else { status = "Enter your Sukhan address first." }
    }

    @MainActor
    private func scheduleReminder() async {
        guard !reminderInQuietHours else {
            status = "Choose a time outside quiet hours."
            return
        }
        let center = UNUserNotificationCenter.current()
        do {
            guard try await center.requestAuthorization(options: [.alert, .sound]) else {
                status = "Enable Sukhan notifications in iPhone Settings."
                return
            }
            let content = UNMutableNotificationContent()
            content.title = "Sukhan"
            content.body = "A few moments for poetry."
            content.sound = .default
            let time = DateComponents(hour: reminderMinutes / 60, minute: reminderMinutes % 60)
            let trigger = UNCalendarNotificationTrigger(dateMatching: time, repeats: true)
            try await center.add(UNNotificationRequest(identifier: notificationID, content: content, trigger: trigger))
            remindersEnabled = true
            status = "Daily reminder scheduled."
        } catch {
            status = "The reminder could not be scheduled."
        }
    }
}

final class ReminderDelegate: NSObject, UIApplicationDelegate, ObservableObject, UNUserNotificationCenterDelegate {
    @Published var openRequested = false

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        DispatchQueue.main.async {
            self.openRequested = true
            completionHandler()
        }
    }
}
