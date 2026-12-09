import SwiftUI
import WidgetKit

struct PoetryDay: TimelineEntry {
    let date: Date
    let urdu: String
    let meaning: String
}

struct PoetryProvider: TimelineProvider {
    private let words = [
        ("آئینہ", "Mirror"), ("خودی", "Selfhood"), ("خواہش", "Longing"),
        ("گل", "Flower"), ("تنہائی", "Solitude"), ("وصل", "Reunion"), ("ہجر", "Separation")
    ]

    func placeholder(in context: Context) -> PoetryDay { entry(for: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (PoetryDay) -> Void) { completion(entry(for: Date())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<PoetryDay>) -> Void) {
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: Date())
        let entries = (0..<7).compactMap { calendar.date(byAdding: .day, value: $0, to: start) }.map(entry)
        completion(Timeline(entries: entries, policy: .atEnd))
    }

    private func entry(for date: Date) -> PoetryDay {
        let index = (Calendar.current.ordinality(of: .day, in: .year, for: date) ?? 1) % words.count
        return PoetryDay(date: date, urdu: words[index].0, meaning: words[index].1)
    }
}

struct PoetryWidgetView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    let entry: PoetryDay
    private let plum = Color(red: 0.43, green: 0.23, blue: 0.36)
    private let rose = Color(red: 0.97, green: 0.89, blue: 0.92)

    var body: some View {
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: "envelope.fill").font(.system(size: 21)).widgetAccentable()
            }
            .accessibilityLabel("Open Sukhan")
        case .accessoryRectangular:
            HStack(spacing: 8) {
                Image(systemName: "envelope.fill").widgetAccentable()
                VStack(alignment: .leading, spacing: 1) {
                    Text("Sukhan").font(.caption.bold())
                    Text("\(entry.urdu) · \(entry.meaning)").font(.caption2).lineLimit(1)
                }
            }
        case .systemMedium:
            HStack(spacing: 16) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Through My Eyes")
                        .font(.system(.headline, design: .serif))
                    Spacer(minLength: 2)
                    Text(entry.urdu)
                        .font(.system(size: 34, weight: .medium, design: .serif))
                        .lineLimit(1).minimumScaleFactor(0.6)
                    Text(entry.meaning).font(.system(.caption, design: .serif))
                    Spacer(minLength: 0)
                    Label("Open your reading room", systemImage: "arrow.up.right")
                        .font(.caption2.weight(.semibold))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                ZStack {
                    RoundedRectangle(cornerRadius: 7)
                        .fill(scheme == .dark ? Color(red: 0.42, green: 0.24, blue: 0.36) : rose)
                        .frame(width: 98, height: 73)
                        .rotationEffect(.degrees(-12))
                    RoundedRectangle(cornerRadius: 7)
                        .fill(scheme == .dark ? Color(red: 0.52, green: 0.30, blue: 0.43) : Color(red: 0.92, green: 0.73, blue: 0.80))
                        .frame(width: 92, height: 63)
                        .rotationEffect(.degrees(10))
                    Image(systemName: "envelope")
                        .font(.system(size: 40, weight: .light))
                        .rotationEffect(.degrees(10))
                        .widgetAccentable()
                    Image(systemName: "sparkle").offset(x: 44, y: -40).widgetAccentable()
                }
                .frame(width: 106)
                .accessibilityHidden(true)
            }
            .foregroundStyle(scheme == .dark ? rose : plum)
        default:
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    Text("SUKHAN").font(.system(size: 9, weight: .semibold)).tracking(2)
                    Spacer()
                    Image(systemName: "sparkle").widgetAccentable()
                }
                Spacer(minLength: 3)
                ZStack(alignment: .trailing) {
                    RoundedRectangle(cornerRadius: 10)
                        .fill(.white.opacity(scheme == .dark ? 0.12 : 0.50))
                        .rotationEffect(.degrees(-7))
                        .frame(width: 65, height: 33)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .accessibilityHidden(true)
                    Image(systemName: "envelope.fill")
                        .font(.title2)
                        .rotationEffect(.degrees(9))
                        .padding(.trailing, 15)
                        .widgetAccentable()
                        .accessibilityHidden(true)
                    Text(entry.urdu).font(.system(size: 30, weight: .medium, design: .serif))
                        .lineLimit(1).minimumScaleFactor(0.55)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                Text(entry.meaning).font(.system(.caption, design: .serif))
                Spacer(minLength: 0)
                Text("WORD OF THE DAY").font(.system(size: 8, weight: .medium)).tracking(1.3)
            }
            .foregroundStyle(scheme == .dark ? rose : plum)
        }
    }
}

@main
struct SukhanWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SukhanDaily", provider: PoetryProvider()) { entry in
            PoetryWidgetView(entry: entry)
                .containerBackground(for: .widget) {
                    Color(red: 0.94, green: 0.82, blue: 0.87).opacity(0.32)
                }
                .widgetURL(URL(string: "sukhan-reader://room"))
        }
        .configurationDisplayName("Sukhan")
        .description("A daily Urdu word and a quick way into your reading room.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
    }
}
