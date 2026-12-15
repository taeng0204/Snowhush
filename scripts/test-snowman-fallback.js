#!/usr/bin/env node
// macOS + Xcode Command Line Tools only: node scripts/test-snowman-fallback.js
// Compiles actual ground/fallback/step/click methods with UI-free collaborators.
// Never launches Snowhush or creates a desktop window. No npm packages needed.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const picture = fs.readFileSync(path.join(root, 'Sources/Snowhush/PictureSnow.swift'), 'utf8');
const snowman = fs.readFileSync(path.join(root, 'Sources/Snowhush/Snowman.swift'), 'utf8');
const simulation = fs.readFileSync(path.join(root, 'Sources/Snowhush/SnowSimulation.swift'), 'utf8');
const fight = fs.readFileSync(path.join(root, 'Sources/Snowhush/SnowballFight.swift'), 'utf8');
function method(name, source = picture) {
  const start = source.indexOf(name);
  assert(start >= 0, 'missing method ' + name);
  const open = source.indexOf('{', start);
  let level = 1, end = open + 1;
  for (; level && end < source.length; end++) {
    if (source[end] === '{') level++;
    if (source[end] === '}') level--;
  }
  assert.equal(level, 0);
  return source.substring(start, end).replace(/^private /, '');
}
// Lifecycle checks complement executable method tests, not an app integration test.
assert(picture.includes('for desktop in desktops.values { desktop.read = false }'), 'depth-on must retry failed reads');
assert(picture.includes('if simulation.keepsAwake { simulation.stirred() }'), 'fallback must wake idle renderer');
assert(picture.indexOf('current = desktop') < picture.indexOf('if simulation.keepsAwake { simulation.stirred() }'), 'wake after desktop selection');
assert(!picture.includes('let ground = fighting ?'), 'depth-off in-flight read must still retain ground');
// Trust is granted only by our below-app-window catcher, never the global monitor.
assert(fight.includes('self?.clicked(NSEvent.mouseLocation, false)'));
assert(fight.includes('ClickCatcher(frame: frame) { [weak self] in self?.clicked(NSEvent.mouseLocation, true) }'));
assert(picture.includes('self?.clicked(at: $0, trustedDesktop: $1)'));
assert(fight.includes('inFrontOfWallpaper: ground?.inFront ?? false'));
assert(fight.includes('inFrontOfWallpaper: self?.ground?.inFront ?? false'));
assert(fight.includes('Int(CGWindowLevelForKey(.desktopIconWindow)) + 1'));
const endGround = snowman.indexOf("/// A snowman's pictures");
assert(endGround > 0);
const swift = `
import AppKit
import Metal
import QuartzCore
import simd
struct WallpaperLight { var width: Int; var height: Int; var cell: Int; var pixels: Data }
struct WallpaperTerrain { var width: Int; var height: Int; var cell: Int; var near: Data; var far: Float; var close: Float }
struct WallpaperRelief { var width: Int; var height: Int; var cell: Int; var hold: Data; var near: Data }
struct WallpaperScene { var light: WallpaperLight; var terrain: WallpaperTerrain; var relief: WallpaperRelief }
enum Wallpaper { static let ground: Float = 0.2 }
${snowman.substring(0, endGround)}
final class Window { var backingScaleFactor: CGFloat = 2; var occlusionState: NSWindow.OcclusionState = [.visible] }
final class Desktop { let window = Window(); var picture: Int?; var ground: SnowmanGround?; var fallbackGround: SnowmanGround?; var terrain: WallpaperTerrain? }
struct Screen { var frame = CGRect(x: -1600, y: 200, width: 1600, height: 1200); var visibleFrame = CGRect(x: -1600, y: 270, width: 1600, height: 1100) }
final class Simulation { var keepsAwake = false; var windowFrames: [SIMD4<Float>] = [] }
final class Renderer { var reliefTexture: MTLTexture? }
final class SnowballRoom { static let shared = SnowballRoom(); var me: String? }
final class Fight {
    var main = false; var steps = 0; var rounds = 0; var placed: SnowmanGround?; var usedRelief: MTLTexture?
    var thrown: (SIMD2<Float>, Float)?
    func showRound(in window: Window) { rounds += 1 }
    func place(in window: Window, ground: SnowmanGround, now: Double) { placed = ground }
    func step(now: Double, relief: MTLTexture, screen: SIMD2<Float>, scale: CGFloat, covers: [SIMD4<Float>], visible: Bool) { steps += 1; usedRelief = relief }
    func figure(at point: SIMD2<Float>) -> (id: String, near: Float)? { nil }
    func throwBall(at point: SIMD2<Float>, near: Float, size: Float, screenWidth: Float) { thrown = (point, near) }
}
final class Harness {
    let device: MTLDevice!; var screen = Screen(); var current: Desktop? = Desktop()
    var wanted = true; var depth = true; var active = true; var loaded: Int?
    var displayID = CGMainDisplayID(); let renderer = Renderer(); let simulation = Simulation()
    var fallbackRelief: MTLTexture?; var fight: Fight?
    init(_ device: MTLDevice? = nil) { self.device = device }
    func makeFight() -> Fight { if let fight { return fight }; let f = Fight(); fight = f; return f }
    func endFight() { fight = nil; simulation.keepsAwake = false }
    ${method('private func fightGround(')}
    ${method('private func neutralRelief(')}
    ${method('func stepFight()')}
    ${method('private func clicked(')}
}
// The strip needs neither a wallpaper nor a GPU, has walkable connected cells,
// neutral lighting and valid depths, and respects bottom offsets on Retina sizes.
for size in [CGSize(width: 800, height: 600), CGSize(width: 1440, height: 900), CGSize(width: 1600, height: 1200), CGSize(width: 3024, height: 1964)] {
    for bottom: Float in [0, 70] {
        let ground = SnowmanGround(stripOn: nil, screen: size, bottom: bottom)
        assert(ground.inFront)
        let cells = ground.near.indices.filter { ground.near[$0] >= 0 }
        assert(cells.count > 60)
        for i in cells {
            let c = SIMD2(i % ground.width, i / ground.width)
            let p = ground.point(of: c)
            assert(p.y >= bottom + 12 && p.y <= bottom + 60)
            assert(ground.cell(at: p) == c)
            assert(abs(ground.near(at: p) - ground.near[i]) < 0.0001)
            let figureHeight = ground.height(near: ground.near[i])
            assert(figureHeight >= 96 && figureHeight <= 128)
            assert(figureHeight == ground.height(near: 0) && figureHeight == ground.height(near: 1))
            assert(ground.tint(at: p) == SIMD3<Float>(repeating: 1))
        }
        var random = SystemRandomNumberGenerator()
        let start = ground.anywhere(using: &random, middling: true)!
        let goal = ground.anywhere(using: &random, middling: false, with: start)!
        assert(start == goal || !ground.path(from: start, to: goal).isEmpty)
    }
}
print("PASS: no-scene ground geometry, neutral light, spawning and paths")
// Real picture ground keeps its original perspective sizing; this is CPU-only too.
do {
    let near = Data(repeating: 166, count: 200 * 150)
    let light = WallpaperLight(width: 1, height: 1, cell: 1, pixels: Data([180, 190, 200, 255]))
    let terrain = WallpaperTerrain(width: 200, height: 150, cell: 8, near: near, far: 0.4, close: 0.9)
    let scene = WallpaperScene(light: light, terrain: terrain, relief: WallpaperRelief(width: 200, height: 150, cell: 8, hold: Data(repeating: 255, count: near.count), near: near))
    let real = SnowmanGround(scene: scene, screen: CGSize(width: 1600, height: 1200))!
    assert(!real.inFront)
    for n: Float in [0.4, 0.55, 0.8, 0.9] {
        let expected = (16 + 93 * pow(real.nearness(n), 1.35)) * real.screen.y / 1440
        assert(abs(real.height(near: n) - expected) < 0.0001)
    }
    assert(real.height(near: real.far) < real.height(near: real.close))
    print("PASS: CPU real-scene perspective sizing unchanged")
}
// CPU-only input regressions, including stale covers, visible-frame and missing-state guards.
do {
    let h = Harness(); h.fight = Fight()
    let first = h.fightGround(on: h.current!)
    // Global-to-display coordinates on an offset display, with no terrain.
    let p = CGPoint(x: h.screen.frame.minX + 800, y: h.screen.frame.minY + 100)
    h.clicked(at: p)
    assert(h.fight!.thrown!.0 == SIMD2<Float>(800, 100))
    assert(abs(h.fight!.thrown!.1 - first.near(at: SIMD2(800, 100))) < 0.0001)
    h.fight!.thrown = nil
    h.simulation.windowFrames = [SIMD4(700, 80, 900, 120)]
    h.clicked(at: p); assert(h.fight!.thrown == nil)
    h.simulation.windowFrames = []

    h.simulation.windowFrames = [SIMD4(700, 80, 900, 120)]
    h.clicked(at: p, trustedDesktop: true)
    assert(h.fight!.thrown!.0 == SIMD2<Float>(800, 100))
    h.fight!.thrown = nil
    h.clicked(at: p, trustedDesktop: false); assert(h.fight!.thrown == nil)
    h.clicked(at: CGPoint(x: p.x, y: h.screen.frame.minY + 10), trustedDesktop: true)
    assert(h.fight!.thrown == nil)
    h.current = nil; h.clicked(at: p, trustedDesktop: true); assert(h.fight!.thrown == nil)
    h.current = Desktop(); h.fight = nil; h.clicked(at: p, trustedDesktop: true)
    print("PASS: CPU click routing, offset coordinates, trusted stale-cover bypass, untrusted cover rejection, visible-frame and missing-state guards")
}
${method('private final class Catching:', fight)}
do {
    let view = Catching(frame: .zero)
    var clicks = 0; view.clicked = { clicks += 1 }
    for flags: NSEvent.ModifierFlags in [[], [.shift], [.command], [.command, .shift], []] {
        let event = NSEvent.mouseEvent(with: .leftMouseDown, location: .zero, modifierFlags: flags, timestamp: 0, windowNumber: 0, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)!
        view.mouseDown(with: event)
    }
    assert(clicks == 2)
    print("PASS: actual catcher mouseDown requires event Command modifier")
}
${method('private struct PictureBall', simulation)}
${method('struct Sprite', simulation)}
${method('private func smoothstep(', simulation)}
final class BallHarness {
    var pictureBalls: [PictureBall] = []
    var snowballs: [(from: SIMD2<Float>, to: SIMD2<Float>, age: Float, start: Float, flight: Float)] = []
    var terrainSpan = (far: Float(0.2), close: Float(1))
    var blocked = false; var shatters = 0; var splattedNear: Float?
    func covered(_ point: SIMD2<Float>) -> Bool { blocked }
    func stirred() {}
    func shatter(at point: SIMD2<Float>, scale: Float = 1, jolts: Bool = true) { shatters += 1 }
    func splat(_ ball: PictureBall) { splattedNear = ball.near }
    ${method('private func farness(', simulation)}
    ${method('func throwIntoPicture(', simulation)}
    ${method('private func throwSnowballs(', simulation)}
    func render() -> [Sprite] {
        let capacity = 10; var count = 0
        var buffer = [Sprite](repeating: Sprite(position: .zero, size: 1, alpha: 1, soft: 1), count: capacity)
        ${method('for ball in pictureBalls where', simulation)}
        return Array(buffer.prefix(count))
    }
}
for origin: Float? in [nil, 0.72] {
    let regular = BallHarness(), front = BallHarness()
    let near: Float = 0.6
    var landed = false
    regular.throwIntoPicture(from: .zero, to: SIMD2(100, 100), near: near, size: 10, from: origin) { _ in false }
    front.throwIntoPicture(from: .zero, to: SIMD2(100, 100), near: near, size: 10, from: origin, inFrontOfWallpaper: true) { point in
        assert(point == SIMD2<Float>(100, 100)); landed = true; return false
    }
    let duration = front.pictureBalls[0].duration
    assert(!regular.pictureBalls[0].inFrontOfWallpaper)
    assert(front.pictureBalls[0].near == near && regular.pictureBalls[0].duration == duration)
    for fraction: Float in [0, 0.25, 0.5, 0.9, 1] {
        regular.pictureBalls[0].age = duration * fraction; front.pictureBalls[0].age = duration * fraction
        let a = regular.pictureBalls[0].placement, b = front.pictureBalls[0].placement
        assert(a.0 == b.0 && a.1 == b.1 && a.2 >= near && a.2 <= 1 && b.2 == -1)
        assert(front.render()[0].scene == -1 && regular.render()[0].scene >= 0)
    }
    front.pictureBalls[0].age = 0
    front.blocked = true; front.pictureBalls[0].crossed = true
    assert(front.render().isEmpty) // Visual flag does not bypass app-window covers.
    front.blocked = false; front.pictureBalls[0].crossed = false
    front.throwSnowballs(dt: duration * 0.5); assert(!landed)
    front.throwSnowballs(dt: duration * 0.6)
    assert(landed && front.pictureBalls.isEmpty && front.splattedNear == near)
}
do {
    let h = BallHarness(); var landed = false
    h.throwIntoPicture(from: .zero, to: SIMD2(100, 100), near: 0.6, size: 10, inFrontOfWallpaper: true) { _ in landed = true; return true }
    h.blocked = true; h.throwSnowballs(dt: h.pictureBalls[0].duration * 0.5)
    assert(h.shatters == 1 && h.pictureBalls.isEmpty && !landed)
}
print("PASS: visual-only flag/default, sprite scene=-1, unchanged depth/trajectory/duration/landing, window-cover render and collision guards")
if let device = MTLCreateSystemDefaultDevice() {
    let h = Harness(device), d = h.current!
    let first = h.fightGround(on: d)
    for _ in 0..<20 { assert(h.fightGround(on: d).id == first.id); h.stepFight() }
    assert(h.fight!.steps == 20 && h.fight!.rounds == 0 && h.simulation.keepsAwake)
    let relief = h.neutralRelief()!
    assert((relief as AnyObject) === (h.neutralRelief()! as AnyObject))
    var bytes = [UInt8](repeating: 9, count: 4)
    bytes.withUnsafeMutableBytes { relief.getBytes($0.baseAddress!, bytesPerRow: 4, from: MTLRegionMake2D(0, 0, 1, 1), mipmapLevel: 0) }
    assert(bytes == [255, 0, 0, 0])
    // A valid scene's real ground must win, even if its GPU relief is absent.
    let near = Data(repeating: 166, count: 200 * 150)
    let light = WallpaperLight(width: 1, height: 1, cell: 1, pixels: Data([180, 190, 200, 255]))
    let terrain = WallpaperTerrain(width: 200, height: 150, cell: 8, near: near, far: 0.4, close: 0.9)
    let scene = WallpaperScene(light: light, terrain: terrain, relief: WallpaperRelief(width: 200, height: 150, cell: 8, hold: Data(repeating: 255, count: near.count), near: near))
    let real = SnowmanGround(scene: scene, screen: h.screen.frame.size)!
    assert(!real.inFront)
    for n: Float in [0.4, 0.55, 0.8, 0.9] {
        let expected = (16 + 93 * pow(real.nearness(n), 1.35)) * real.screen.y / 1440
        assert(abs(real.height(near: n) - expected) < 0.0001)
    }
    d.ground = real; d.terrain = terrain; d.picture = 7; h.loaded = 7
    h.stepFight(); assert(h.fight!.placed!.id == real.id)
    let custom = device.makeTexture(descriptor: MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: 1, height: 1, mipmapped: false))!
    h.renderer.reliefTexture = custom; h.stepFight()
    assert((h.fight!.usedRelief! as AnyObject) === (custom as AnyObject))
    h.loaded = 8; h.stepFight()
    assert((h.fight!.usedRelief! as AnyObject) === (relief as AnyObject))
    SnowballRoom.shared.me = "local-test"; h.displayID = CGMainDisplayID() &+ 1; h.stepFight(); assert(!h.fight!.main)
    h.displayID = CGMainDisplayID(); h.stepFight(); assert(h.fight!.main)
    h.depth = false; h.stepFight(); assert(h.fight == nil && !h.simulation.keepsAwake)
    h.depth = true; h.active = false; h.stepFight(); assert(h.fight == nil)
    h.active = true; h.wanted = false; h.stepFight(); assert(h.fight == nil)
    print("PASS: missing picture/scene/texture, stable identity, Metal pixels/cache, clicks/covers, real ground/relief priority, stale relief, room display selection, stop guards")
} else {
    print("SKIP: Metal-dependent lifecycle/texture tests (no GPU available; CPU input/ball/size tests ran)")
}
`;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'snowhush-fallback-'));
try {
  const file = path.join(temp, 'main.swift');
  fs.writeFileSync(file, swift);
  cp.execFileSync('xcrun', ['swift', file], { stdio: 'inherit' });
  console.log('PASS: lifecycle source guards (depth retry, idle wake, desktop ordering)');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
