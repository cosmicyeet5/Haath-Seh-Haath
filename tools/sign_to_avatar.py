"""
Turn a phone video of a real ISL signer into a cartoon-avatar sign video for the site.

The AI here is pose tracking (Google MediaPipe): it follows the signer's body, both hands
(21 points each) and face, then redraws them as a simple friendly figure. The movement is the
signer's own, so the sign stays as correct as the person who signed it. The avatar hides the
signer's identity and gives every video the same look.

Check every output against the original before it goes on the site. Tracking can lose a
finger when hands overlap or move fast, and the face is simplified.

Setup (once):
    pip install mediapipe opencv-python-headless numpy
    (ffmpeg must also be installed, for browser-friendly .mp4 files)

Use:
    python sign_to_avatar.py hello_raw.mp4 ../videos/greetings/hello.mp4
    python sign_to_avatar.py hello_raw.mp4 review_hello.mp4 --side-by-side

Recording tips: plain background, good light, camera fixed at chest height, whole upper body and
both hands in frame, signer wears plain clothes in a colour different from their skin,
one sign per clip, 2 to 4 seconds, start and end with hands down.
"""
import argparse
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

MODELS = {
    "pose": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task",
    "hand": "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task",
    "face": "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task",
}
MODEL_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")

# Colours (BGR)
BG = (246, 240, 232)
SKIN = (150, 190, 235)
SKIN_DARK = (105, 145, 200)
SHIRT = (160, 120, 40)
HAIR = (50, 40, 35)
LINE = (60, 50, 45)
LEFT_TINT = (120, 175, 225)  # slightly different tone so the two hands are easy to tell apart

FINGERS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20]]
PALM = [0, 1, 5, 9, 13, 17]
FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377,
             152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
LIPS_OUTER = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
LIPS_INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]
L_BROW = [70, 63, 105, 66, 107]
R_BROW = [336, 296, 334, 293, 300]
L_EYE = [33, 160, 158, 133, 153, 144]
R_EYE = [362, 385, 387, 263, 373, 380]


def model_path(name):
    os.makedirs(MODEL_DIR, exist_ok=True)
    path = os.path.join(MODEL_DIR, name + ".task")
    if not os.path.exists(path):
        print(f"Downloading {name} model...")
        urllib.request.urlretrieve(MODELS[name], path)
    return path


def px(lm, w, h):
    return np.array([lm.x * w, lm.y * h])


class Smoother:
    """Light smoothing so the avatar does not jitter. Keeps the last good value for a few frames
    if a hand drops out, then lets it disappear."""

    def __init__(self, alpha=0.6, hold=3):
        self.alpha, self.hold, self.prev, self.missing = alpha, hold, None, 0

    def __call__(self, pts):
        if pts is None:
            self.missing += 1
            if self.prev is not None and self.missing <= self.hold:
                return self.prev
            self.prev = None
            return None
        self.missing = 0
        self.prev = pts if self.prev is None else self.alpha * pts + (1 - self.alpha) * self.prev
        return self.prev


def draw_limb(img, a, b, width, colour):
    a, b = tuple(int(v) for v in a), tuple(int(v) for v in b)
    cv2.line(img, a, b, LINE, width + 4, cv2.LINE_AA)
    cv2.line(img, a, b, colour, width, cv2.LINE_AA)


def draw_hand(img, pts, scale, colour):
    t = max(4, int(scale * 0.09))
    palm = pts[PALM].astype(np.int32)
    cv2.fillConvexPoly(img, cv2.convexHull(palm), colour, cv2.LINE_AA)
    cv2.polylines(img, [cv2.convexHull(palm)], True, LINE, 2, cv2.LINE_AA)
    for f in FINGERS:
        for i in range(len(f) - 1):
            draw_limb(img, pts[f[i]], pts[f[i + 1]], t, colour)
    for tip in (4, 8, 12, 16, 20):  # nails, so fingertips and their direction read clearly
        cv2.circle(img, tuple(pts[tip].astype(int)), max(2, t // 3), (225, 235, 250), -1, cv2.LINE_AA)


def draw_face(img, f):
    oval = f[FACE_OVAL].astype(np.int32)
    cv2.fillPoly(img, [oval], SKIN, cv2.LINE_AA)
    cv2.polylines(img, [oval], True, LINE, 2, cv2.LINE_AA)
    top = f[10]
    hair = np.vstack([f[FACE_OVAL[-9:]], f[FACE_OVAL[:10]]]).astype(np.int32)
    cv2.polylines(img, [hair], False, HAIR, 10, cv2.LINE_AA)
    cv2.circle(img, tuple(top.astype(int)), 6, HAIR, -1, cv2.LINE_AA)
    for brow in (L_BROW, R_BROW):  # eyebrows matter: questions and feelings show on the face
        cv2.polylines(img, [f[brow].astype(np.int32)], False, HAIR, 5, cv2.LINE_AA)
    for eye in (L_EYE, R_EYE):
        cv2.fillPoly(img, [f[eye].astype(np.int32)], (255, 255, 255), cv2.LINE_AA)
        cv2.polylines(img, [f[eye].astype(np.int32)], True, LINE, 2, cv2.LINE_AA)
        c = f[eye].mean(axis=0).astype(int)
        cv2.circle(img, tuple(c), 3, LINE, -1, cv2.LINE_AA)
    cv2.fillPoly(img, [f[LIPS_OUTER].astype(np.int32)], (90, 90, 190), cv2.LINE_AA)
    cv2.fillPoly(img, [f[LIPS_INNER].astype(np.int32)], (50, 40, 90), cv2.LINE_AA)


def draw_frame(shape, pose, hands, face):
    h, w = shape[:2]
    img = np.full((h, w, 3), BG, np.uint8)
    if pose is None:
        return img
    ls, rs, le, re, lw, rw = (pose[i] for i in (11, 12, 13, 14, 15, 16))
    shoulder = np.linalg.norm(ls - rs)
    arm = max(8, int(shoulder * 0.22))
    # body
    hip_l = pose[23] if pose[23][1] < h * 1.5 else ls + [0, shoulder * 1.4]
    hip_r = pose[24] if pose[24][1] < h * 1.5 else rs + [0, shoulder * 1.4]
    torso = np.array([ls, rs, hip_r, hip_l]).astype(np.int32)
    cv2.fillConvexPoly(img, torso, SHIRT, cv2.LINE_AA)
    neck_top = face[152] if face is not None else (ls + rs) / 2 - [0, shoulder * 0.3]
    draw_limb(img, (ls + rs) / 2, neck_top, int(shoulder * 0.25), SKIN_DARK)
    # arms: shirt sleeve to elbow, skin to wrist
    for s, e, wr in ((ls, le, lw), (rs, re, rw)):
        draw_limb(img, s, e, arm, SHIRT)
        draw_limb(img, e, wr, int(arm * 0.8), SKIN)
    if face is not None:
        draw_face(img, face)
    else:
        nose = pose[0]
        cv2.circle(img, tuple(nose.astype(int)), int(shoulder * 0.35), SKIN, -1, cv2.LINE_AA)
    for side, pts in hands.items():
        if pts is not None:
            draw_hand(img, pts, shoulder, SKIN if side == "Right" else LEFT_TINT)
    return img


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--side-by-side", action="store_true", help="put the original next to the avatar, for checking")
    args = ap.parse_args()

    cap = cv2.VideoCapture(args.input)
    if not cap.isOpened():
        sys.exit(f"Could not open {args.input}")
    fps = cap.get(cv2.CAP_PROP_FPS) or 30

    run = vision.RunningMode.VIDEO
    pose_lm = vision.PoseLandmarker.create_from_options(vision.PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=model_path("pose")), running_mode=run))
    hand_lm = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=model_path("hand")), running_mode=run, num_hands=2,
        min_hand_detection_confidence=0.4, min_tracking_confidence=0.4))
    face_lm = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=model_path("face")), running_mode=run))

    sm = {"pose": Smoother(0.7), "face": Smoother(0.7), "Left": Smoother(0.75), "Right": Smoother(0.75)}
    tmpdir = tempfile.mkdtemp()
    raw = os.path.join(tmpdir, "raw.mp4")
    writer, n, hand_frames = None, 0, 0

    while True:
        ok, frame = cap.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
        t = int(n * 1000 / fps)
        pr, hr, fr = (lm.detect_for_video(image, t) for lm in (pose_lm, hand_lm, face_lm))

        pose = sm["pose"](np.array([px(l, w, h) for l in pr.pose_landmarks[0]]) if pr.pose_landmarks else None)
        face = sm["face"](np.array([px(l, w, h) for l in fr.face_landmarks[0]]) if fr.face_landmarks else None)
        found = {}
        for lms, hd in zip(hr.hand_landmarks, hr.handedness):
            found[hd[0].category_name] = np.array([px(l, w, h) for l in lms])
        hands = {s: sm[s](found.get(s)) for s in ("Left", "Right")}
        hand_frames += bool(found)

        out = draw_frame(frame.shape, pose, hands, face)
        if args.side_by_side:
            out = np.hstack([frame, out])
        if writer is None:
            writer = cv2.VideoWriter(raw, cv2.VideoWriter_fourcc(*"mp4v"), fps, (out.shape[1], out.shape[0]))
        writer.write(out)
        n += 1

    cap.release()
    if writer is None:
        sys.exit("No frames read from the video.")
    writer.release()

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    if shutil.which("ffmpeg"):  # H.264 so it plays in every browser
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-c:v", "libx264", "-pix_fmt", "yuv420p",
                        "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-movflags", "+faststart", "-an", args.output],
                       check=True)
    else:
        shutil.copy(raw, args.output)
        print("ffmpeg not found: the file may not play in some browsers.")
    shutil.rmtree(tmpdir, ignore_errors=True)
    print(f"Done: {args.output} ({n} frames, hands found in {hand_frames}).")
    parts = os.path.normpath(os.path.abspath(args.output)).split(os.sep)
    if not args.side_by_side and len(parts) >= 3 and parts[-3] == "videos":
        key = parts[-2] + ":" + os.path.splitext(parts[-1])[0]
        print("The site will show it only after a fluent ISL signer approves it. Then add this line to video-checks.js:")
        print(f'  "{key}": "Checked by <signer\'s name>, <date>",')
    if n and hand_frames / n < 0.8:
        print("Warning: hands were lost in many frames. Re-record with better light or slower signing.")


if __name__ == "__main__":
    main()
