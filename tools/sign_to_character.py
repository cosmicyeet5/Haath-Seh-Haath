"""
Haath Se Haath signer character: turns a real ISL signer's video into a friendly cartoon teacher
in the site's style. Uses the same MediaPipe tracking as tools/sign_to_avatar.py (body, both hands
with 21 points each, face), so every finger position comes from the real signer.

Hands are drawn part by part (palm and each finger) from far to near using the tracked depth, so
fingers that hook or overlap read correctly. The two hands wear different wristbands so a child can
tell them apart.

Use (needs: pip install mediapipe opencv-python-headless numpy; ffmpeg to shrink the result):
    python sign_to_character.py q_raw.mp4 q_full.mp4 --crop 280,20,1000,560 --width 960
    python sign_to_character.py q_raw.mp4 q_check.mp4 --side-by-side --crop 280,20,1000,560 --width 640
    ffmpeg -i q_full.mp4 -vf fps=30 -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart -an ../videos/alphabet/q.mp4

Cut the clip to one sign first (hands down at the start and end). Always compare the side-by-side
check with the original before using a video: tracking can lose a finger when hands overlap.
The first one, alphabet Q (15 Dec 2026), was traced from SignAble's alphabet video, 4.7-7.4 s.
"""
import argparse, os, sys
import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions, vision

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sign_to_avatar import model_path, Smoother, FACE_OVAL, LIPS_OUTER, LIPS_INNER, L_BROW, R_BROW, L_EYE, R_EYE


def bgr(h):
    h = h.lstrip("#"); return (int(h[4:6], 16), int(h[2:4], 16), int(h[0:2], 16))


INK = bgr("#22092F")
BG = bgr("#FFF5E1")
BG_DOT = bgr("#F6E3C2")
HALO = bgr("#FFD9E6")
SHIRT = bgr("#E0115F")
SHIRT_DARK = bgr("#A80C48")
SKIN = bgr("#C98B5E")
SKIN_LIGHT = bgr("#D9A27A")
SKIN_SHADE = bgr("#A96E45")
HAIR = bgr("#2A1035")
CHEEK = bgr("#F06C91")
LIP = bgr("#B8365A")
MOUTH = bgr("#4A0F2A")
BAND = {"Right": bgr("#FFC72C"), "Left": bgr("#12B5CB")}
NAIL = bgr("#F4D5BE")

FINGERS = {"thumb": [1, 2, 3, 4], "index": [5, 6, 7, 8], "middle": [9, 10, 11, 12], "ring": [13, 14, 15, 16], "pinky": [17, 18, 19, 20]}
PALM = [0, 1, 5, 9, 13, 17]


def ip(p): return (int(round(p[0])), int(round(p[1])))


def capsule(img, a, b, w, fill, outline=3):
    cv2.line(img, ip(a), ip(b), INK, int(w + 2 * outline), cv2.LINE_AA)
    cv2.line(img, ip(a), ip(b), fill, int(w), cv2.LINE_AA)


def finger(img, pts, chain, w0, w1, fill, base):
    """A finger as tapered segments: an ink pass first, then the colour pass, so the joints stay clean."""
    seq = [base] + [pts[i][:2] for i in chain]
    ws = np.linspace(w0, w1, len(seq) - 1)
    for k in range(len(seq) - 1):
        cv2.line(img, ip(seq[k]), ip(seq[k + 1]), INK, int(ws[k] + 6), cv2.LINE_AA)
    for k in range(len(seq) - 1):
        cv2.line(img, ip(seq[k]), ip(seq[k + 1]), fill, int(ws[k]), cv2.LINE_AA)
    tip, prev = np.array(seq[-1]), np.array(seq[-2])
    d = tip - prev; n = np.linalg.norm(d) or 1; d = d / n
    nail = tip - d * ws[-1] * 0.28
    ang = np.degrees(np.arctan2(d[1], d[0]))
    cv2.ellipse(img, ip(nail), (max(2, int(ws[-1] * 0.32)), max(2, int(ws[-1] * 0.24))), ang, 0, 360, NAIL, -1, cv2.LINE_AA)


def draw_hand(img, pts, side):
    """pts: (21, 3) in output pixels, z in MediaPipe's relative depth (smaller = nearer)."""
    scale = np.linalg.norm(pts[9][:2] - pts[0][:2])
    if scale < 4: return
    w = scale * 0.25
    palm = pts[PALM][:, :2]
    hull = cv2.convexHull(palm.astype(np.float32)).reshape(-1, 2)
    c = hull.mean(axis=0); hull = c + (hull - c) * 0.98
    parts = [("palm", float(np.mean(pts[PALM][:, 2])))]
    for name, ch in FINGERS.items():
        parts.append((name, float(np.mean(pts[ch][:, 2]))))
    parts.sort(key=lambda p: -p[1])  # far first
    # a round wrist joint so the forearm flows into the palm
    cv2.circle(img, ip(pts[0][:2]), int(scale * 0.33) + 3, INK, -1, cv2.LINE_AA)
    cv2.circle(img, ip(pts[0][:2]), int(scale * 0.33), SKIN, -1, cv2.LINE_AA)
    for name, _ in parts:
        if name == "palm":
            poly = hull.astype(np.int32)
            cv2.fillPoly(img, [poly], SKIN, cv2.LINE_AA)
            cv2.polylines(img, [poly], True, INK, 3, cv2.LINE_AA)
        elif name == "thumb":
            finger(img, pts, FINGERS["thumb"][1:], w * 1.15, w * 0.95, SKIN_LIGHT, pts[1][:2] * .6 + pts[0][:2] * .4)
        else:
            ch = FINGERS[name]
            finger(img, pts, ch[1:], w, w * 0.82, SKIN_LIGHT, pts[ch[0]][:2])
    # wristband, so each hand is easy to tell apart
    wr, mid = pts[0][:2], pts[9][:2]
    d = wr - mid; d = d / (np.linalg.norm(d) or 1)
    capsule(img, wr + d * scale * 0.38, wr + d * scale * 0.62, scale * 0.5, BAND[side], 3)


def draw_scene(shape, pose, hands, face, order):
    h, w = shape
    img = np.full((h, w, 3), BG, np.uint8)
    for y in range(18, h, 36):  # kolam dots
        for x in range(18 + (y // 36 % 2) * 18, w, 36):
            cv2.circle(img, (x, y), 3, BG_DOT, -1, cv2.LINE_AA)
    if pose is None:
        return img
    ls, rs, le, re, lw, rw = (pose[i][:2] for i in (11, 12, 13, 14, 15, 16))
    sh = np.linalg.norm(ls - rs)
    mid = (ls + rs) / 2
    head_c = face[FACE_OVAL].mean(axis=0) if face is not None else pose[0][:2]
    cv2.circle(img, ip(head_c + [0, sh * 0.55]), int(sh * 1.05), HALO, -1, cv2.LINE_AA)
    # long hair behind the head and shoulders
    if face is not None:
        oval = face[FACE_OVAL]
        hw = (oval[:, 0].max() - oval[:, 0].min()) * 0.62
        top = oval[:, 1].min()
        hy = (top + mid[1] + sh * .2) / 2
        ax = (int(hw * 1.12), int((mid[1] + sh * .2 - top) / 2 + hw * .1))
        cv2.ellipse(img, ip((head_c[0], hy)), ax, 0, 0, 360, HAIR, -1, cv2.LINE_AA)
        cv2.ellipse(img, ip((head_c[0], hy)), ax, 0, 0, 360, INK, 3, cv2.LINE_AA)
    # body
    hip_l = ls + [sh * 0.05, sh * 1.5]; hip_r = rs + [-sh * 0.05, sh * 1.5]
    torso = np.array([ls + [sh * .08, 0], rs - [sh * .08, 0], hip_r, hip_l], np.int32)
    cv2.fillPoly(img, [torso], SHIRT, cv2.LINE_AA); cv2.polylines(img, [torso], True, INK, 4, cv2.LINE_AA)
    # neck and collar
    neck_top = face[152][:2] if face is not None else mid - [0, sh * .3]
    capsule(img, mid - [0, sh * .02], neck_top, sh * 0.26, SKIN_SHADE, 3)
    collar = np.array([mid + [-sh * .2, -sh * .02], mid + [0, sh * .2], mid + [sh * .2, -sh * .02]], np.int32)
    cv2.fillPoly(img, [collar], SHIRT_DARK, cv2.LINE_AA); cv2.polylines(img, [collar], True, INK, 3, cv2.LINE_AA)
    # head
    if face is not None:
        oval = face[FACE_OVAL].astype(np.int32)
        hp = np.vstack([oval, oval[:1]])
        top_pts = face[FACE_OVAL][face[FACE_OVAL][:, 1] < head_c[1]]
        cv2.fillPoly(img, [oval], SKIN, cv2.LINE_AA); cv2.polylines(img, [oval], True, INK, 4, cv2.LINE_AA)
        # fringe
        brow_y = face[L_BROW + R_BROW][:, 1].mean()
        cut = top + (brow_y - top) * 0.5
        fr = np.vstack([top_pts[top_pts[:, 1] < cut], [[head_c[0] + hw * .7, cut], [head_c[0] - hw * .7, cut + (brow_y - top) * .12]]]).astype(np.int32)
        cv2.fillPoly(img, [cv2.convexHull(fr)], HAIR, cv2.LINE_AA)
        for brow in (L_BROW, R_BROW):
            cv2.polylines(img, [face[brow].astype(np.int32)], False, HAIR, max(4, int(sh * .03)), cv2.LINE_AA)
        for eye in (L_EYE, R_EYE):
            e = face[eye]; c = e.mean(axis=0)
            ew = np.linalg.norm(e[0] - e[3]); eh = np.linalg.norm(e[1] - e[5]) + np.linalg.norm(e[2] - e[4])
            open_ = eh / (2 * ew + 1e-6)
            r = int(ew * 0.82)
            if open_ < 0.13:  # blink
                cv2.ellipse(img, ip(c), (r, int(r * .5)), 0, 20, 160, INK, 3, cv2.LINE_AA)
            else:
                cv2.circle(img, ip(c), r, (255, 255, 255), -1, cv2.LINE_AA); cv2.circle(img, ip(c), r, INK, 3, cv2.LINE_AA)
                cv2.circle(img, ip(c + [0, r * .1]), int(r * .55), INK, -1, cv2.LINE_AA)
                cv2.circle(img, ip(c + [-r * .2, -r * .15]), max(2, int(r * .18)), (255, 255, 255), -1, cv2.LINE_AA)
            cv2.circle(img, ip(c + [0, ew * 1.05]), int(ew * .42), CHEEK, -1, cv2.LINE_AA)
        cv2.fillPoly(img, [face[LIPS_OUTER].astype(np.int32)], LIP, cv2.LINE_AA)
        cv2.polylines(img, [face[LIPS_OUTER].astype(np.int32)], True, INK, 2, cv2.LINE_AA)
        cv2.fillPoly(img, [face[LIPS_INNER].astype(np.int32)], MOUTH, cv2.LINE_AA)
    arm = sh * 0.22
    # arms and hands: the far arm and hand first
    for side in order:
        s, e, wr = (ls, le, lw) if side == "Left" else (rs, re, rw)
        capsule(img, s, e, arm, SHIRT, 4)
        hp = hands.get(side)
        end = hp[0][:2] if hp is not None else wr
        capsule(img, e, end, arm * .78, SKIN, 4)
        cv2.circle(img, ip(e), int(arm * .48), SHIRT, -1, cv2.LINE_AA)  # sleeve hem
        if hp is not None:
            draw_hand(img, hp, side)
        else:
            cv2.circle(img, ip(wr), int(arm * .7), SKIN_LIGHT, -1, cv2.LINE_AA); cv2.circle(img, ip(wr), int(arm * .7), INK, 3, cv2.LINE_AA)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input"); ap.add_argument("output")
    ap.add_argument("--side-by-side", action="store_true")
    ap.add_argument("--crop", default="", help="x0,y0,x1,y1 in source pixels")
    ap.add_argument("--width", type=int, default=960)
    a = ap.parse_args()
    cap = cv2.VideoCapture(a.input); fps = cap.get(cv2.CAP_PROP_FPS) or 30
    W, H = int(cap.get(3)), int(cap.get(4))
    x0, y0, x1, y1 = [float(v) for v in a.crop.split(",")] if a.crop else (0, 0, W, H)
    s = a.width / (x1 - x0); ow, oh = a.width, int(round((y1 - y0) * s / 2) * 2)
    T = lambda p: (p[..., :2] - [x0, y0]) * s
    run = vision.RunningMode.VIDEO
    pose_lm = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=model_path("pose")), running_mode=run))
    hand_lm = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(base_options=BaseOptions(model_asset_path=model_path("hand")), running_mode=run, num_hands=2, min_hand_detection_confidence=0.4, min_tracking_confidence=0.4))
    face_lm = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=model_path("face")), running_mode=run))
    sm = {"pose": Smoother(0.7), "face": Smoother(0.7), "Left": Smoother(0.75), "Right": Smoother(0.75)}
    frames, n, lost = [], 0, 0
    while True:
        ok, frame = cap.read()
        if not ok: break
        image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
        t = int(n * 1000 / fps)
        pr, hr, fr = (lm.detect_for_video(image, t) for lm in (pose_lm, hand_lm, face_lm))
        pose = sm["pose"](np.array([[l.x * W, l.y * H, l.z] for l in pr.pose_landmarks[0]]) if pr.pose_landmarks else None)
        face = sm["face"](np.array([[l.x * W, l.y * H] for l in fr.face_landmarks[0]]) if fr.face_landmarks else None)
        if face is not None:  # mascot proportions: a bigger head, grown upward from the chin
            chin = face[152].copy(); face = chin + (face - chin) * 1.22
        found = {}
        for lms, hd in zip(hr.hand_landmarks, hr.handedness):
            # hand z is relative to the wrist; scale it to pixels like x so depth ordering is meaningful
            found[hd[0].category_name] = np.array([[l.x * W, l.y * H, l.z * W] for l in lms])
        hands = {k: sm[k](found.get(k)) for k in ("Left", "Right")}
        lost += len(found) < 2 and any(v is not None for v in found.values())
        # which hand is nearer the camera: the pose wrists' depth (15 = left wrist, 16 = right wrist)
        order = ["Left", "Right"]
        if pose is not None and pose[16][2] > pose[15][2]: order = ["Right", "Left"]
        th = {k: (np.hstack([T(v), v[:, 2:3] * s]) if v is not None else None) for k, v in hands.items()}
        out = draw_scene((oh, ow), np.hstack([T(pose), pose[:, 2:3]]) if pose is not None else None, th, T(face) if face is not None else None, order)
        if a.side_by_side:
            src = cv2.resize(frame[int(y0):int(y1), int(x0):int(x1)], (ow, oh))
            out = np.hstack([src, out])
        frames.append(out); n += 1
    cap.release()
    fourcc_tried = []
    for fourcc, ext in (("avc1", ".mp4"), ("H264", ".mp4"), ("VP80", ".webm"), ("mp4v", ".mp4")):
        path = os.path.splitext(a.output)[0] + ext
        wr = cv2.VideoWriter(path, cv2.VideoWriter_fourcc(*fourcc), fps, (frames[0].shape[1], frames[0].shape[0]))
        if wr.isOpened():
            for f in frames: wr.write(f)
            wr.release(); print(f"Done: {path} ({fourcc}, {n} frames, one hand lost in {lost})"); break
        fourcc_tried.append(fourcc)
    print("codecs that would not open:", fourcc_tried)


if __name__ == "__main__":
    main()
