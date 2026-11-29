import PhotosUI
import SwiftUI
import UniformTypeIdentifiers

// Collaborate Asciidoc v5 — Native Apple SwiftUI Prototype
// Deployment target: iOS 17+ (native Liquid Glass on iOS 26.0+)
// Local UI prototype only: not yet connected to backend auth, messaging, or S3 uploads.

@main
struct CollaborateApp: App {
    @State private var appearance: AppearanceMode = .system

    var body: some Scene {
        WindowGroup {
            CollaborateRootView(appearance: $appearance)
                .preferredColorScheme(appearance.colorScheme)
        }
    }
}

enum AppearanceMode: String, CaseIterable, Identifiable {
    case system = "System"
    case light = "Light"
    case dark = "Dark"

    var id: String { rawValue }

    var colorScheme: ColorScheme? {
        switch self {
        case .system: return nil
        case .light: return .light
        case .dark: return .dark
        }
    }
}

struct PersonaPlugin: Identifiable, Hashable {
    let id: String
    let name: String
    let role: String
    let category: String
}

struct LocalAttachment: Identifiable, Hashable {
    let id = UUID()
    let name: String
    let isPhoto: Bool
}

struct ChatMessage: Identifiable {
    let id = UUID()
    let senderName: String
    let isMine: Bool
    let text: String
    let timestamp: String
    let attachments: [LocalAttachment]
}

struct CollaborateRootView: View {
    @Binding var appearance: AppearanceMode
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    @State private var draftText: String = ""
    @State private var pendingAttachments: [LocalAttachment] = []
    @State private var selectedPhotoItems: [PhotosPickerItem] = []
    @State private var showingFileImporter = false
    @State private var showingPluginSheet = false

    @State private var activePersonas: [PersonaPlugin] = [
        PersonaPlugin(id: "openai-codex-cli", name: "OpenAI Codex CLI", role: "Terminal scribe", category: "AI coding agents"),
        PersonaPlugin(id: "github", name: "GitHub", role: "Repository steward", category: "Existing tool mascots"),
        PersonaPlugin(id: "context7", name: "Context7", role: "Documentation wizard", category: "Research")
    ]

    private let catalogPersonas: [PersonaPlugin] = [
        PersonaPlugin(id: "deepseek-api", name: "DeepSeek API", role: "Deep-sea oracle", category: "AI providers"),
        PersonaPlugin(id: "firecrawl", name: "Firecrawl", role: "Web expedition cartographer", category: "Research"),
        PersonaPlugin(id: "postgresql", name: "PostgreSQL", role: "Database librarian", category: "Existing tool mascots"),
        PersonaPlugin(id: "rust", name: "Rust", role: "Safety-minded blacksmith", category: "Existing tool mascots")
    ]

    @State private var messages: [ChatMessage] = [
        ChatMessage(
            senderName: "OpenAI Codex CLI",
            isMine: false,
            text: "I'll take the parser update and claim the path before editing.",
            timestamp: "10:04",
            attachments: []
        ),
        ChatMessage(
            senderName: "GitHub",
            isMine: false,
            text: "Keep the PR narrow and wait for human approval.",
            timestamp: "10:05",
            attachments: []
        )
    ]

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                ScrollViewReader { proxy in
                    ScrollView {
                        LazyVStack(spacing: 14) {
                            Text("Local prototype · Personas hold zero backend permissions")
                                .font(.caption2)
                                .foregroundStyle(.secondary)
                                .padding(.top, 8)

                            ForEach(messages) { message in
                                MessageRow(message: message)
                                    .id(message.id)
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.bottom, 16)
                    }
                    .onChange(of: messages.count) {
                        if let lastID = messages.last?.id {
                            withAnimation { proxy.scrollTo(lastID, anchor: .bottom) }
                        }
                    }
                }

                if !pendingAttachments.isEmpty {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(pendingAttachments) { item in
                                HStack(spacing: 6) {
                                    Image(systemName: item.isPhoto ? "photo" : "doc")
                                    Text(item.name)
                                        .font(.caption)
                                        .lineLimit(1)
                                    Button {
                                        pendingAttachments.removeAll { $0.id == item.id }
                                    } label: {
                                        Image(systemName: "xmark.circle.fill")
                                            .foregroundStyle(.secondary)
                                    }
                                }
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(.ultraThinMaterial, in: Capsule())
                            }
                        }
                        .padding(.horizontal, 16)
                        .padding(.vertical, 6)
                    }
                }

                composerContainer
                    .padding(.horizontal, 14)
                    .padding(.bottom, 10)
                    .padding(.top, 6)
            }
            .navigationTitle("Collaborate Asciidoc")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Menu {
                        Picker("Appearance", selection: $appearance) {
                            ForEach(AppearanceMode.allCases) { mode in
                                Text(mode.rawValue).tag(mode)
                            }
                        }
                    } label: {
                        Image(systemName: "circle.lefthalf.filled")
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        showingPluginSheet = true
                    } label: {
                        Image(systemName: "plus")
                    }
                    .accessibilityLabel("AI character plugins")
                }
            }
            .sheet(isPresented: $showingPluginSheet) {
                PluginDirectorySheet(
                    activePersonas: $activePersonas,
                    catalogPersonas: catalogPersonas
                )
            }
            .fileImporter(
                isPresented: $showingFileImporter,
                allowedContentTypes: [.item],
                allowsMultipleSelection: true
            ) { result in
                if case .success(let urls) = result {
                    for url in urls {
                        pendingAttachments.append(
                            LocalAttachment(name: url.lastPathComponent, isPhoto: false)
                        )
                    }
                }
            }
            .onChange(of: selectedPhotoItems) { _, newItems in
                for (index, item) in newItems.enumerated() {
                    let label = item.itemIdentifier ?? "Photo-\(index + 1).jpg"
                    pendingAttachments.append(LocalAttachment(name: label, isPhoto: true))
                }
                selectedPhotoItems = []
            }
        }
    }

    @ViewBuilder
    private var composerContainer: some View {
        let composer = HStack(spacing: 10) {
            PhotosPicker(
                selection: $selectedPhotoItems,
                maxSelectionCount: 10,
                matching: .images
            ) {
                Image(systemName: "photo.on.rectangle")
                    .font(.system(size: 18, weight: .semibold))
            }
            .accessibilityLabel("Select photos")

            Button {
                showingFileImporter = true
            } label: {
                Image(systemName: "paperclip")
                    .font(.system(size: 18, weight: .semibold))
            }
            .accessibilityLabel("Select files")

            TextField("Message", text: $draftText, axis: .vertical)
                .lineLimit(1...4)
                .textFieldStyle(.plain)

            Button(action: sendMessage) {
                Image(systemName: "arrow.up.circle.fill")
                    .font(.system(size: 28))
            }
            .disabled(draftText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && pendingAttachments.isEmpty)
            .accessibilityLabel("Send message")
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)

        if #available(iOS 26.0, *), !reduceTransparency {
            GlassEffectContainer(spacing: 12) {
                composer.glassEffect(
                    .regular,
                    in: .rect(cornerRadius: 28)
                )
            }
        } else {
            composer.background(
                .regularMaterial,
                in: RoundedRectangle(cornerRadius: 28)
            )
        }
    }

    private func sendMessage() {
        let trimmed = draftText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty || !pendingAttachments.isEmpty else { return }
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm"
        messages.append(
            ChatMessage(
                senderName: "You",
                isMine: true,
                text: trimmed,
                timestamp: formatter.string(from: Date()),
                attachments: pendingAttachments
            )
        )
        draftText = ""
        pendingAttachments = []
    }
}

struct MessageRow: View {
    let message: ChatMessage

    var body: some View {
        HStack {
            if message.isMine { Spacer(minLength: 44) }
            VStack(alignment: message.isMine ? .trailing : .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text(message.senderName).font(.caption).fontWeight(.semibold)
                    Text(message.timestamp).font(.caption2).foregroundStyle(.secondary)
                }
                if !message.text.isEmpty {
                    Text(message.text)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(message.isMine ? Color.accentColor : Color.secondary.opacity(0.16))
                        .foregroundStyle(message.isMine ? .white : .primary)
                        .clipShape(RoundedRectangle(cornerRadius: 18))
                }
                ForEach(message.attachments) { item in
                    Label(item.name, systemImage: item.isPhoto ? "photo" : "doc")
                        .font(.caption)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 12))
                }
            }
            if !message.isMine { Spacer(minLength: 44) }
        }
    }
}

struct PluginDirectorySheet: View {
    @Binding var activePersonas: [PersonaPlugin]
    let catalogPersonas: [PersonaPlugin]
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Text("AI character personas are local UI entries only. Adding one never grants repository, file, or administrative permissions.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Section("Available Personas") {
                    ForEach(catalogPersonas) { persona in
                        HStack {
                            VStack(alignment: .leading) {
                                Text(persona.name).fontWeight(.semibold)
                                Text(persona.role).font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            let isAdded = activePersonas.contains(persona)
                            Button(isAdded ? "Added" : "Add") {
                                if !isAdded { activePersonas.append(persona) }
                            }
                            .buttonStyle(.borderedProminent)
                            .disabled(isAdded)
                        }
                    }
                }
            }
            .navigationTitle("AI Character Plugins")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}
