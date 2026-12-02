const fs = require('fs'), path = require('path');
const root = 'ffpanel';
fs.mkdirSync(path.join(root, '.github/workflows'), { recursive: true });
const F = {};

F['control'] = `Package: com.venice.ffpanel
Name: FF Panel
Version: 2.0
Architecture: iphoneos-arm64
Description: Panel aimbot, aim assist, ESP lineas y cajas con resolucion difusa
Maintainer: Venice
`;

F['Makefile'] = `TARGET := iphone:clang:latest:13.0
ARCHS := arm64
INSTALL_TARGET_PROCESSES := FreeFire FreeFireMAX
include $(THEOS)/makefiles/common.mk
TWEAK_NAME := FFPanel
FFPanel_FILES := Tweak.xm Panel.m Aim.mm ESPView.m
FFPanel_CFLAGS := -fobjc-arc -O2 -std=c++17
FFPanel_FRAMEWORKS := UIKit Foundation QuartzCore
FFPanel_LIBRARIES := substrate
include $(THEOS_MAKE_PATH)/tweak.mk
`;

F['il2cpp.h'] = `#pragma once
#include <stdint.h>
#include <stddef.h>
typedef struct { float x, y, z; } Vec3;
typedef struct { float x, y, z, w; } Quat;
typedef struct Il2CppArray { void *klass, *monitor, *bounds; uintptr_t max_length; } Il2CppArray;
void *il2cpp_domain_get(void);
void *il2cpp_domain_get_assemblies(void *d, size_t *n);
void *il2cpp_assembly_get_image(void *a);
void *il2cpp_class_from_name(void *img, const char *ns, const char *n);
void *il2cpp_class_get_field_from_name(void *k, const char *n);
void il2cpp_field_get_value(void *o, void *f, void *out);
void *il2cpp_class_get_method_from_name(void *k, const char *n, int argc);
void *il2cpp_class_get_methods(void *k, void **it);
const char *il2cpp_method_get_name(void *m);
uint32_t il2cpp_image_get_class_count(void *img);
void *il2cpp_image_get_class(void *img, uint32_t i);
void *il2cpp_runtime_invoke(void *m, void *o, void **p, void **e);
void *il2cpp_object_unbox(void *o);
void il2cpp_thread_attach(void *d);
`;

F['ffpanel.json'] = `{
  "aimbot": true,
  "aim_assist": true,
  "auto": true,
  "esp": true,
  "lines": true,
  "boxes": true,
  "headshot": true,
  "head_fallback": true,
  "fov": 105.0,
  "smooth": 0.28,
  "chest_offset": 1.05,
  "head_offset": 1.62,
  "auto_resolve": true,
  "resolve_retry_sec": 5
}
`;

F['entitlements.plist'] = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>get-task-allow</key><true/>
<key>platform-application</key><true/>
</dict></plist>
`;

F['Aim.h'] = `#import <Foundation/Foundation.h>
#import "il2cpp.h"
@interface Aim : NSObject
+ (void)start; + (void)stop; + (void)reloadConfig; + (void)resolveNow;
+ (NSArray *)targets; + (NSString *)logText;
@property (class) float fov, smooth, chestOffset, headOffset;
@property (class) BOOL aimbot, aimAssist, autoAim, esp, lines, boxes, headshot, headFallback;
@end
`;

F['Aim.mm'] = `#import "Aim.h"
#include <dlfcn.h>

static void *hIl = NULL;
static void *(*f_dom)(void);
static void *(*f_asms)(void *, size_t *);
static void *(*f_img)(void *);
static void *(*f_cls)(void *, const char *, const char *);
static void *(*f_fld)(void *, const char *);
static void (*f_fget)(void *, void *, void *);
static void *(*f_mth)(void *, const char *, int);
static void *(*f_mths)(void *, void **);
static const char *(*f_mname)(void *);
static uint32_t (*f_icount)(void *);
static void *(*f_iget)(void *, uint32_t);
static void *(*f_inv)(void *, void *, void **, void **);
static void *(*f_unb)(void *);
static void (*f_att)(void *);

static void *img = NULL;
static CADisplayLink *lk = nil;
static NSMutableString *gLog = nil;
static NSMutableArray *gT = nil;
static void *cCam = NULL, *cMgr = NULL, *cPly = NULL, *cTr = NULL;
static double lastTry = 0;

@implementation Aim
static float _fov = 105, _sm = .28f, _ch = 1.05f, _hd = 1.62f;
static BOOL _ab = YES, _aa = YES, _au = YES, _esp = YES, _ln = YES, _bx = YES, _head = YES, _fb = YES;

+ (float)fov { return _fov; } + (void)setFov:(float)v { _fov = v; }
+ (float)smooth { return _sm; } + (void)setSmooth:(float)v { _sm = v; }
+ (float)chestOffset { return _ch; } + (void)setChestOffset:(float)v { _ch = v; }
+ (float)headOffset { return _hd; } + (void)setHeadOffset:(float)v { _hd = v; }
+ (BOOL)aimbot { return _ab; } + (void)setAimbot:(BOOL)v { _ab = v; }
+ (BOOL)aimAssist { return _aa; } + (void)setAimAssist:(BOOL)v { _aa = v; }
+ (BOOL)autoAim { return _au; } + (void)setAutoAim:(BOOL)v { _au = v; }
+ (BOOL)esp { return _esp; } + (void)setEsp:(BOOL)v { _esp = v; }
+ (BOOL)lines { return _ln; } + (void)setLines:(BOOL)v { _ln = v; }
+ (BOOL)boxes { return _bx; } + (void)setBoxes:(BOOL)v { _bx = v; }
+ (BOOL)headshot { return _head; } + (void)setHeadshot:(BOOL)v { _head = v; }
+ (BOOL)headFallback { return _fb; } + (void)setHeadFallback:(BOOL)v { _fb = v; }
+ (NSArray *)targets { return gT ?: @[]; }
+ (NSString *)logText { return gLog ?: @""; }

+ (void)log:(NSString *)s {
  if (!gLog) gLog = [NSMutableString new];
  [gLog appendFormat:@"%@\\n", s];
  [gLog writeToFile:[NSHomeDirectory() stringByAppendingPathComponent:@"Documents/ffpanel.log"]
         atomically:YES encoding:NSUTF8StringEncoding error:nil];
}

+ (void)syms {
  if (hIl) return;
  hIl = dlopen("Frameworks/UnityFramework.framework/UnityFramework", RTLD_NOW);
  if (!hIl) hIl = dlopen("@executable_path/Frameworks/UnityFramework.framework/UnityFramework", RTLD_NOW);
  if (!hIl) return;
  f_dom = dlsym(hIl, "il2cpp_domain_get");
  f_asms = dlsym(hIl, "il2cpp_domain_get_assemblies");
  f_img = dlsym(hIl, "il2cpp_assembly_get_image");
  f_cls = dlsym(hIl, "il2cpp_class_from_name");
  f_fld = dlsym(hIl, "il2cpp_class_get_field_from_name");
  f_fget = dlsym(hIl, "il2cpp_field_get_value");
  f_mth = dlsym(hIl, "il2cpp_class_get_method_from_name");
  f_mths = dlsym(hIl, "il2cpp_class_get_methods");
  f_mname = dlsym(hIl, "il2cpp_method_get_name");
  f_icount = dlsym(hIl, "il2cpp_image_get_class_count");
  f_iget = dlsym(hIl, "il2cpp_image_get_class");
  f_inv = dlsym(hIl, "il2cpp_runtime_invoke");
  f_unb = dlsym(hIl, "il2cpp_object_unbox");
  f_att = dlsym(hIl, "il2cpp_thread_attach");
}

+ (BOOL)class:(void *)k hasMethodLike:(NSString *)needle {
  void *it = NULL; void *m;
  while ((m = f_mths(k, &it))) {
    const char *n = f_mname(m);
    if (n && [[NSString stringWithUTF8String:n].lowercaseString containsString:needle]) return YES;
  }
  return NO;
}

+ (void)resolveNow {
  [self syms];
  if (!f_dom) { [self log:@"UnityFramework no cargado"]; return; }
  void *d = f_dom(); if (!d) return;
  if (f_att) f_att(d);
  size_t n = 0; void **as = (void **)f_asms(d, &n);
  for (size_t i = 0; i < n; i++) {
    void *im = f_img(as[i]); if (!im) continue;
    uint32_t total = f_icount(im);
    for (uint32_t j = 0; j < total; j++) {
      void *k = f_iget(im, j); if (!k) continue;
      if (!cCam && [self class:k hasMethodLike:@"worldtoscreen"]) cCam = k;
      if (!cMgr && [self class:k hasMethodLike:@"allplayers"]) cMgr = k;
      if (!cPly && [self class:k hasMethodLike:@"get_transform"] &&
          [self class:k hasMethodLike:@"dead"]) cPly = k;
      if (!cTr && f_cls(im, "", "Transform")) cTr = f_cls(im, "", "Transform");
      if (cCam && cMgr && cPly) { img = im; break; }
    }
    if (cCam && cMgr && cPly) break;
  }
  [self log:[NSString stringWithFormat:@"cam=%p mgr=%p ply=%p", cCam, cMgr, cPly]];
}

+ (void *)mth:(NSArray *)names on:(void *)c argc:(int)a {
  if (!c) return NULL;
  for (NSString *n in names) { void *m = f_mth(c, n.UTF8String, a); if (m) return m; }
  return NULL;
}
+ (Vec3)pos:(void *)tr {
  void *m = [self mth:@[@"get_position"] on:cTr argc:0];
  if (!m || !tr) return (Vec3){0,0,0};
  void *b = f_inv(m, tr, NULL, NULL);
  return b ? *(Vec3 *)f_unb(b) : (Vec3){0,0,0};
}

+ (void)tick {
  if (!img && CFAbsoluteTimeGetCurrent() - lastTry > 5) {
    lastTry = CFAbsoluteTimeGetCurrent();
    [self resolveNow];
  }
  if (!img) return;
  if (!_ab && !_aa && !_esp) return;

  void *cm = [self mth:@[@"get_main", @"get_Main"] on:cCam argc:0];
  void *cam = cm ? f_inv(cm, NULL, NULL, NULL) : NULL;
  if (!cam) return;
  void *gt = [self mth:@[@"get_transform"] on:cCam argc:0];
  void *ctr = gt ? f_inv(gt, cam, NULL, NULL) : NULL;
  Vec3 eye = [self pos:ctr];

  void *gi = [self mth:@[@"GetInstance", @"get_Instance", @"Instance"] on:cMgr argc:0];
  void *pm = gi ? f_inv(gi, NULL, NULL, NULL) : NULL;
  if (!pm) return;
  void *gp = [self mth:@[@"GetAllPlayers", @"get_AllPlayers", @"get_Players"] on:cMgr argc:0];
  void *list = gp ? f_inv(gp, pm, NULL, NULL) : NULL;
  if (!list) return;
  void *lK = f_cls(img, "", "System.Collections.Generic.List\`1");
  void *fIt = f_fld(lK, "_items"); if (!fIt) return;
  Il2CppArray *arr = NULL; f_fget(list, fIt, &arr);
  if (!arr || !arr->max_length) return;
  void **data = (void **)((char *)arr + 0x20);

  void *gpt = [self mth:@[@"get_transform"] on:cPly argc:0];
  void *dead = [self mth:@[@"get_IsDead", @"IsDead", @"get_isDead"] on:cPly argc:0];
  void *w2s = [self mth:@[@"WorldToScreenPoint"] on:cCam argc:1];

  CGSize sc = [UIScreen mainScreen].bounds.size;
  float best = _fov; Vec3 tgt = {0,0,0}; BOOL found = NO;
  NSMutableArray *out = [NSMutableArray array];

  for (uintptr_t i = 0; i < arr->max_length; i++) {
    void *pl = data[i]; if (!pl) continue;
    if (dead) { void *b = f_inv(dead, pl, NULL, NULL); if (b && *(bool *)f_unb(b)) continue; }
    void *tr = gpt ? f_inv(gpt, pl, NULL, NULL) : NULL; if (!tr) continue;
    Vec3 base = [self pos:tr];
    Vec3 chest = base; chest.y += _ch;
    Vec3 head = base; head.y += _hd;
    if (!w2s) continue;
    void *a1[1] = { &head };
    void *bh = f_inv(w2s, cam, a1, NULL); if (!bh) continue;
    Vec3 sh = *(Vec3 *)f_unb(bh);
    BOOL ok = sh.z > 0 && sh.x > 8 && sh.x < sc.width - 8 && sh.y > 8 && sh.y < sc.height - 8;
    Vec3 aim = (_head && ok) ? head : chest;
    if (_head && !ok && !_fb) continue;
    void *a2[1] = { &aim };
    void *bs = f_inv(w2s, cam, a2, NULL); if (!bs) continue;
    Vec3 s = *(Vec3 *)f_unb(bs);
    if (s.z <= 0) continue;
    if (_esp && (_ln || _bx)) {
      NSMutableDictionary *d = [NSMutableDictionary dictionary];
      d[@"p"] = [NSValue valueWithCGPoint:CGPointMake(s.x, s.y)];
      if (_bx) d[@"r"] = [NSValue valueWithCGRect:CGRectMake(s.x - 22, s.y - 60, 44, 84)];
      [out addObject:d];
    }
    float dx = s.x - sc.width / 2, dy = s.y - sc.height / 2;
    float d2 = sqrtf(dx * dx + dy * dy);
    if (d2 < best) { best = d2; tgt = aim; found = YES; }
  }
  gT = out;
  if (!found || (!_ab && !_aa)) return;

  Vec3 f = { tgt.x - eye.x, tgt.y - eye.y, tgt.z - eye.z };
  float l = sqrtf(f.x * f.x + f.y * f.y + f.z * f.z);
  if (l < .001f) return;
  f.x /= l; f.y /= l; f.z /= l;
  void *qK = f_cls(img, "", "Quaternion");
  void *look = [self mth:@[@"LookRotation"] on:qK argc:1];
  if (!look || !ctr) return;
  void *a3[1] = { &f };
  void *qb = f_inv(look, NULL, a3, NULL); if (!qb) return;
  Quat target = *(Quat *)f_unb(qb);
  Quat oq = target;
  if (_sm > .06f) {
    void *gr = [self mth:@[@"get_rotation"] on:cTr argc:0];
    void *sl = [self mth:@[@"Slerp"] on:qK argc:3];
    if (gr && sl) {
      void *cb = f_inv(gr, ctr, NULL, NULL);
      if (cb) {
        Quat cur = *(Quat *)f_unb(cb);
        float t = 1.0f - _sm; if (t < .05f) t = .05f;
        void *a4[3] = { &cur, &target, &t };
        void *sb = f_inv(sl, NULL, a4, NULL);
        if (sb) oq = *(Quat *)f_unb(sb);
      }
    }
  }
  void *sr = [self mth:@[@"set_rotation"] on:cTr argc:1];
  if (!sr) return;
  void *a5[1] = { &oq };
  f_inv(sr, ctr, a5, NULL);
}

+ (void)start {
  if (lk) return;
  [self syms];
  [self resolveNow];
  if (!img) { [self log:@"no resuelto, reintentando"]; }
  lk = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick)];
  [lk addToRunLoop:[NSRunLoop mainRunLoop] forMode:NSRunLoopCommonModes];
}
+ (void)stop { [lk invalidate]; lk = nil; }
+ (void)reloadConfig {}
@end
`;

F['Panel.h'] = `#import <UIKit/UIKit.h>
@interface Panel : UIWindow
+ (instancetype)shared;
- (void)toggle;
@end
`;

F['Panel.m'] = `#import "Panel.h"
#import "Aim.h"
@implementation Panel
static Panel *g = nil;
+ (instancetype)shared { if (!g) g = [[Panel alloc] initWithFrame:[UIScreen mainScreen].bounds]; return g; }
- (instancetype)initWithFrame:(CGRect)f {
  self = [super initWithFrame:f];
  self.windowLevel = 1000; self.backgroundColor = UIColor.clearColor;
  self.rootViewController = [UIViewController new];
  UIView *b = [[UIView alloc] initWithFrame:CGRectMake(12, 80, 300, 500)];
  b.backgroundColor = [UIColor colorWithWhite:0 alpha:.86]; b.layer.cornerRadius = 14;
  [self.rootViewController.view addSubview:b];
  UILabel *t = [[UILabel alloc] initWithFrame:CGRectMake(14, 10, 270, 24)];
  t.text = @"FF PANEL v2  3 dedos x3"; t.textColor = UIColor.systemGreenColor;
  t.font = [UIFont boldSystemFontOfSize:14]; [b addSubview:t];
  NSArray *n = @[@"Aimbot", @"Aim Assist", @"Auto", @"Cabeza", @"ESP", @"Lineas", @"Cajas"];
  for (int i = 0; i < n.count; i++) {
    UISwitch *s = [[UISwitch alloc] initWithFrame:CGRectMake(200, 40 + i * 38, 51, 31)];
    s.tag = 100 + i; s.on = YES;
    [s addTarget:self action:@selector(sw:) forControlEvents:UIControlEventValueChanged];
    [b addSubview:s];
    UILabel *l = [[UILabel alloc] initWithFrame:CGRectMake(14, 40 + i * 38, 180, 31)];
    l.text = n[i]; l.textColor = UIColor.whiteColor; l.font = [UIFont systemFontOfSize:13];
    [b addSubview:l];
  }
  UILabel *fl = [[UILabel alloc] initWithFrame:CGRectMake(14, 316, 270, 20)];
  fl.text = @"FOV 105"; fl.textColor = UIColor.whiteColor; fl.font = [UIFont systemFontOfSize:13];
  fl.tag = 200; [b addSubview:fl];
  UISlider *fs = [[UISlider alloc] initWithFrame:CGRectMake(14, 338, 270, 30)];
  fs.minimumValue = 30; fs.maximumValue = 320; fs.value = 105; fs.tag = 201;
  [fs addTarget:self action:@selector(sl:) forControlEvents:UIControlEventValueChanged];
  [b addSubview:fs];
  UILabel *sl = [[UILabel alloc] initWithFrame:CGRectMake(14, 372, 270, 20)];
  sl.text = @"Suavizado 0.28"; sl.textColor = UIColor.whiteColor;
  sl.font = [UIFont systemFontOfSize:13]; sl.tag = 202; [b addSubview:sl];
  UISlider *ss = [[UISlider alloc] initWithFrame:CGRectMake(14, 394, 270, 30)];
  ss.minimumValue = .05; ss.maximumValue = 1; ss.value = .28; ss.tag = 203;
  [ss addTarget:self action:@selector(sl:) forControlEvents:UIControlEventValueChanged];
  [b addSubview:ss];
  UIButton *r = [UIButton buttonWithType:UIButtonTypeSystem];
  r.frame = CGRectMake(14, 430, 130, 34);
  [r setTitle:@"Reenganchar" forState:UIControlStateNormal];
  [r addTarget:self action:@selector(re) forControlEvents:UIControlEventTouchUpInside];
  [b addSubview:r];
  UIButton *x = [UIButton buttonWithType:UIButtonTypeSystem];
  x.frame = CGRectMake(154, 430, 130, 34);
  [x setTitle:@"Ocultar" forState:UIControlStateNormal];
  [x addTarget:self action:@selector(toggle) forControlEvents:UIControlEventTouchUpInside];
  [b addSubview:x];
  return self;
}
- (void)sw:(UISwitch *)s {
  switch (s.tag) {
    case 100: Aim.aimbot = s.on; break;
    case 101: Aim.aimAssist = s.on; break;
    case 102: Aim.autoAim = s.on; break;
    case 103: Aim.headshot = s.on; break;
    case 104: Aim.esp = s.on; break;
    case 105: Aim.lines = s.on; break;
    case 106: Aim.boxes = s.on; break;
  }
}
- (void)sl:(UISlider *)s {
  if (s.tag == 201) { Aim.fov = s.value;
    ((UILabel *)[self viewWithTag:200]).text = [NSString stringWithFormat:@"FOV %.0f", s.value]; }
  if (s.tag == 203) { Aim.smooth = s.value;
    ((UILabel *)[self viewWithTag:202]).text = [NSString stringWithFormat:@"Suavizado %.2f", s.value]; }
}
- (void)re { [Aim resolveNow]; }
- (void)toggle { self.hidden = !self.hidden; }
@end
`;

F['ESPView.h'] = `#import <UIKit/UIKit.h>
@interface ESPView : UIView
@end
`;

F['ESPView.m'] = `#import "ESPView.h"
#import "Aim.h"
@implementation ESPView
- (instancetype)initWithFrame:(CGRect)f {
  self = [super initWithFrame:f];
  self.backgroundColor = UIColor.clearColor; self.userInteractionEnabled = NO;
  [NSTimer scheduledTimerWithTimeInterval:.05 repeats:YES block:^(NSTimer *t) {
    if (!self.hidden) [self setNeedsDisplay];
  }];
  return self;
}
- (void)drawRect:(CGRect)r {
  CGContextRef c = UIGraphicsGetCurrentContext();
  CGPoint o = CGPointMake(r.size.width / 2, r.size.height);
  for (NSDictionary *d in [Aim targets]) {
    if ([Aim lines]) {
      CGContextSetStrokeColorWithColor(c, UIColor.systemCyanColor.CGColor);
      CGContextSetLineWidth(c, 1.0);
      CGContextMoveToPoint(c, o.x, o.y);
      CGPoint p = [d[@"p"] CGPointValue];
      CGContextAddLineToPoint(c, p.x, p.y);
      CGContextStrokePath(c);
    }
    if ([Aim boxes]) {
      NSValue *v = d[@"r"];
      if (v) {
        CGContextSetStrokeColorWithColor(c, UIColor.systemGreenColor.CGColor);
        CGContextSetLineWidth(c, 1.2);
        CGRect b = v.CGRectValue;
        CGContextStrokeRect(c, b);
        CGContextStrokeRect(c, CGRectMake(b.origin.x, b.origin.y, b.size.width, 12));
      }
    }
  }
}
@end
`;

F['Tweak.xm'] = `#import <UIKit/UIKit.h>
#import "Panel.h"
#import "Aim.h"
#import "ESPView.h"

static void setup(UIWindow *w) {
  UITapGestureRecognizer *t = [[UITapGestureRecognizer alloc]
    initWithTarget:[Panel shared] action:@selector(toggle)];
  t.numberOfTouchesRequired = 3; t.numberOfTapsRequired = 3;
  [w addGestureRecognizer:t];
  ESPView *e = [[ESPView alloc] initWithFrame:[UIScreen mainScreen].bounds];
  [[Panel shared].rootViewController.view insertSubview:e atIndex:0];
}

%hook UIApplication
- (void)applicationDidFinishLaunching:(UIApplication *)a {
  %orig;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 6 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
    [[Panel shared] makeKeyAndVisible];
    setup([UIApplication sharedApplication].keyWindow);
    [Aim start];
  });
}
%end
`;

F['build.sh'] = `#!/bin/bash
set -e
IPA="$1"; OUT="$2"
[ -z "$OUT" ] && OUT="FFPanel.ipa"
[ -z "$IPA" ] && { echo "uso: ./build.sh decrypted.ipa"; exit 1; }
make
DYL=$(find .theos -name "FFPanel.dylib" | head -1)
rm -rf work && mkdir work && cd work
unzip -q "../$IPA"
APP=$(ls -d Payload/*.app | head -1)
BIN=$(ls "$APP" | grep -v '.' | head -1)
cp "../$DYL" "$APP/FFPanel.dylib"
insert_dylib --inplace "@executable_path/FFPanel.dylib" "$APP/$BIN"
ldid -S../entitlements.plist "$APP/FFPanel.dylib"
ldid -S../entitlements.plist "$APP/$BIN"
cd .. && zip -qry "$OUT" work/Payload && rm -rf work
echo "listo: $OUT"
`;

F['.github/workflows/build.yml'] = `name: build
on: workflow_dispatch
jobs:
  ipa:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - run: |
          brew install ldid insert_dylib
          git clone --recursive https://github.com/theos/theos.git $HOME/theos
          echo "THEOS=$HOME/theos" >> $GITHUB_ENV
      - run: make && ./build.sh input.ipa FFPanel.ipa
      - uses: actions/upload-artifact@v4
        with: { name: FFPanel, path: FFPanel.ipa }
`;

for (const [n, c] of Object.entries(F)) fs.writeFileSync(path.join(root, n), c);
fs.chmodSync(path.join(root, 'build.sh'), 0o755);
console.log('creado en ' + path.resolve(root));