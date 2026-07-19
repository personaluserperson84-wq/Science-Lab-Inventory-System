import { useCallback, useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Camera,
  CameraOff,
  Zap,
  ZapOff,
  RotateCcw,
  RefreshCw,
  X,
  CheckCircle2,
} from "lucide-react";

// ─── Supported barcode formats ─────────────────────────────────────────────
const SCAN_HINTS = new Map<DecodeHintType, unknown>([
  [
    DecodeHintType.POSSIBLE_FORMATS,
    [
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.QR_CODE,
      BarcodeFormat.DATA_MATRIX,
      BarcodeFormat.ITF,
    ],
  ],
  [DecodeHintType.TRY_HARDER, true],
]);

type ScanState = "idle" | "requesting" | "scanning" | "success" | "denied" | "error";

export interface BarcodeScannerProps {
  open: boolean;
  onClose: () => void;
  onScan: (value: string) => void;
}

export function BarcodeScanner({ open, onClose, onScan }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const mountedRef = useRef(false);
  const scanFiredRef = useRef(false); // prevent duplicate scan callbacks
  const streamRef = useRef<MediaStream | null>(null);

  const [scanState, setScanState] = useState<ScanState>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [currentDeviceIdx, setCurrentDeviceIdx] = useState(0);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [scannedValue, setScannedValue] = useState("");

  // ─── Stop & release camera ─────────────────────────────────────────────
  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      /* ignore */
    }
    controlsRef.current = null;

    // Also stop any raw stream tracks (belt-and-suspenders)
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // ─── Detect torch support after stream starts ──────────────────────────
  const detectTorch = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    const checkSupport = () => {
      const stream = video.srcObject as MediaStream | null;
      if (!stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track) return;
      try {
        const caps = track.getCapabilities?.() as Record<string, unknown> | undefined;
        const supported =
          typeof caps?.torch === "boolean" ||
          (Array.isArray(caps?.torch) && (caps.torch as unknown[]).length > 0);
        if (mountedRef.current) setTorchSupported(supported);
      } catch {
        /* getCapabilities not supported */
      }
    };

    // Check immediately and also after metadata loads
    checkSupport();
    video.addEventListener("loadedmetadata", checkSupport, { once: true });
    // Fallback: check again after 800ms for slow devices
    const t = setTimeout(() => {
      if (mountedRef.current) checkSupport();
    }, 800);
    return t;
  }, []);

  // ─── Core scanner start ────────────────────────────────────────────────
  const startScanner = useCallback(
    async (deviceId?: string, retryWithoutConstraints = false) => {
      if (!mountedRef.current) return;

      stopCamera();
      setScanState("requesting");
      setErrorMsg("");
      setTorchOn(false);
      setTorchSupported(false);
      scanFiredRef.current = false;

      // Determine constraints
      let constraints: MediaStreamConstraints;
      if (deviceId) {
        constraints = { video: { deviceId: { exact: deviceId } } };
      } else if (retryWithoutConstraints) {
        constraints = { video: true };
      } else {
        constraints = {
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920, min: 640 },
            height: { ideal: 1080, min: 480 },
          },
        };
      }

      try {
        // ── Step 1: Explicitly request camera permission ──────────────────
        // This ensures the browser shows the permission prompt before ZXing
        // takes over, and gives us a stream reference for torch control.
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (!mountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        // ── Step 2: Enumerate devices (labels available after permission) ──
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          const videoDevices = allDevices.filter((d) => d.kind === "videoinput");
          if (mountedRef.current && videoDevices.length > 0) {
            setDevices(videoDevices);
            if (!deviceId) {
              const rearIdx = videoDevices.findIndex((d) =>
                /back|rear|environment/i.test(d.label)
              );
              if (rearIdx >= 0) setCurrentDeviceIdx(rearIdx);
            }
          }
        } catch {
          /* enumeration failure is non-fatal */
        }

        if (!mountedRef.current || !videoRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        setScanState("scanning");

        // ── Step 3: Hand the stream to ZXing ──────────────────────────────
        // Attach the stream to the video element first so ZXing sees it
        videoRef.current.srcObject = stream;

        const reader = new BrowserMultiFormatReader(SCAN_HINTS, {
          delayBetweenScanAttempts: 50,
          delayBetweenScanSuccess: 500,
        });

        // Use decodeFromStream which accepts an existing MediaStream
        const controls = await reader.decodeFromStream(
          stream,
          videoRef.current,
          (result, err) => {
            // err is NotFoundException when no barcode found — completely normal
            if (!result || scanFiredRef.current || !mountedRef.current) return;
            if (err) return; // skip decode errors

            const text = result.getText();
            if (!text) return;

            scanFiredRef.current = true;
            setScannedValue(text);
            setScanState("success");
            stopCamera();

            setTimeout(() => {
              if (mountedRef.current) {
                onScan(text);
                onClose();
              }
            }, 700);
          }
        );

        if (mountedRef.current) {
          controlsRef.current = controls;
          // Detect torch after ZXing attaches to stream
          detectTorch();
        } else {
          controls.stop();
        }
      } catch (err: unknown) {
        if (!mountedRef.current) return;
        const e = err as { name?: string; message?: string; constraint?: string };
        const name = e?.name ?? "";

        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setScanState("denied");
          setErrorMsg(
            "Camera access denied. Tap the camera icon in your browser's address bar to allow access, then tap Try Again."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setScanState("error");
          setErrorMsg("No camera found on this device.");
        } else if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
          setScanState("error");
          setErrorMsg(
            "Camera is in use by another app. Close other apps using the camera and tap Try Again."
          );
        } else if (name === "OverconstrainedError") {
          // Retry without the ideal facingMode or with a simpler constraint
          if (!retryWithoutConstraints && !deviceId) {
            await startScanner(undefined, true);
          } else {
            setScanState("error");
            setErrorMsg("Camera configuration not supported on this device. Try switching cameras.");
          }
        } else if (name === "SecurityError") {
          setScanState("denied");
          setErrorMsg("Camera access is blocked by your browser's security policy. Ensure you're on HTTPS.");
        } else {
          setScanState("error");
          setErrorMsg(
            e?.message
              ? `Camera error: ${e.message}`
              : "Could not start camera. Please try again."
          );
        }
      }
    },
    [stopCamera, detectTorch, onScan, onClose]
  );

  // ─── Toggle torch / flashlight ─────────────────────────────────────────
  const toggleTorch = useCallback(async () => {
    try {
      const stream = streamRef.current ?? (videoRef.current?.srcObject as MediaStream | null);
      if (!stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track) return;
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      if (mountedRef.current) setTorchOn(next);
    } catch {
      /* torch not supported or failed */
    }
  }, [torchOn]);

  // ─── Switch between cameras ────────────────────────────────────────────
  const switchCamera = useCallback(() => {
    if (devices.length <= 1) return;
    const nextIdx = (currentDeviceIdx + 1) % devices.length;
    setCurrentDeviceIdx(nextIdx);
    startScanner(devices[nextIdx].deviceId);
  }, [devices, currentDeviceIdx, startScanner]);

  // ─── Retry ─────────────────────────────────────────────────────────────
  const handleRetry = useCallback(() => {
    setErrorMsg("");
    const deviceId = devices[currentDeviceIdx]?.deviceId;
    startScanner(deviceId || undefined);
  }, [startScanner, devices, currentDeviceIdx]);

  // ─── Lifecycle: start when open, stop when closed ─────────────────────
  useEffect(() => {
    if (!open) {
      mountedRef.current = false;
      stopCamera();
      setScanState("idle");
      return;
    }

    mountedRef.current = true;
    scanFiredRef.current = false;
    setScannedValue("");
    setTorchOn(false);
    setScanState("idle");

    // Small delay so Dialog finishes mounting the video element
    const timer = setTimeout(() => {
      if (mountedRef.current) startScanner();
    }, 80);

    return () => {
      clearTimeout(timer);
      mountedRef.current = false;
      stopCamera();
      setScanState("idle");
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const isActive = scanState === "scanning";
  const isError = scanState === "denied" || scanState === "error";

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className="p-0 overflow-hidden rounded-2xl border-0 bg-black max-w-sm w-[calc(100vw-2rem)] [&>button]:hidden"
        style={{ maxHeight: "90dvh" }}
      >
        {/* ── Header ─────────────────────────────────────────────────── */}
        <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/95 via-black/60 to-transparent pointer-events-none">
          <span className="text-white font-semibold text-sm tracking-wide drop-shadow pointer-events-auto">
            Scan Barcode
          </span>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center transition-colors pointer-events-auto"
            aria-label="Close scanner"
          >
            <X size={16} className="text-white" />
          </button>
        </div>

        {/* ── Camera Viewport ─────────────────────────────────────────── */}
        <div className="relative w-full bg-black" style={{ aspectRatio: "3/4" }}>
          {/* Video element — always rendered so ref is stable */}
          <video
            ref={videoRef}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
              scanState === "success" ? "opacity-20" : "opacity-100"
            }`}
            playsInline
            muted
            autoPlay
          />

          {/* Scanning overlay */}
          {isActive && (
            <>
              {/* Dark vignette edges */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    "radial-gradient(ellipse 60% 55% at 50% 48%, transparent 60%, rgba(0,0,0,0.72) 100%)",
                }}
              />

              {/* Scanner frame */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative w-64 h-44">
                  {/* Corner brackets */}
                  {(["tl", "tr", "bl", "br"] as const).map((c) => (
                    <div
                      key={c}
                      className={[
                        "absolute w-8 h-8 border-[3px] border-primary",
                        c === "tl" ? "top-0 left-0 border-r-0 border-b-0 rounded-tl-lg" : "",
                        c === "tr" ? "top-0 right-0 border-l-0 border-b-0 rounded-tr-lg" : "",
                        c === "bl" ? "bottom-0 left-0 border-r-0 border-t-0 rounded-bl-lg" : "",
                        c === "br" ? "bottom-0 right-0 border-l-0 border-t-0 rounded-br-lg" : "",
                      ].join(" ")}
                    />
                  ))}

                  {/* Animated scan line */}
                  <div className="absolute left-3 right-3 h-0.5 rounded-full scan-line bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_8px_2px_hsl(var(--primary)/0.6)]" />
                </div>
              </div>

              {/* Hint text */}
              <p className="absolute bottom-20 inset-x-0 text-center text-white/65 text-xs px-6 pointer-events-none">
                Hold steady · Align barcode within the frame
              </p>
            </>
          )}

          {/* Requesting state */}
          {scanState === "requesting" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80">
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 rounded-full border-4 border-primary/20 animate-ping" />
                <div className="absolute inset-0 rounded-full bg-white/10 flex items-center justify-center">
                  <Camera className="w-7 h-7 text-white animate-pulse" />
                </div>
              </div>
              <p className="text-white/80 text-sm font-medium">Requesting camera…</p>
            </div>
          )}

          {/* Success state */}
          {scanState === "success" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <div className="w-20 h-20 rounded-full bg-emerald-500/25 flex items-center justify-center ring-4 ring-emerald-400/40">
                <CheckCircle2 className="w-11 h-11 text-emerald-400" />
              </div>
              <p className="text-white font-bold text-lg tracking-tight">Scanned!</p>
              <Badge className="font-mono bg-white/20 text-white border-0 text-xs px-3 py-1 max-w-[260px] truncate">
                {scannedValue}
              </Badge>
            </div>
          )}

          {/* Error / Denied state */}
          {isError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center bg-black/85">
              <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center ring-4 ring-red-500/20">
                <CameraOff className="w-8 h-8 text-red-400" />
              </div>
              <p className="text-white/90 text-sm leading-relaxed max-w-[240px]">{errorMsg}</p>
              <Button
                onClick={handleRetry}
                className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg"
              >
                <RotateCcw size={15} />
                Try Again
              </Button>
            </div>
          )}
        </div>

        {/* ── Bottom Controls ──────────────────────────────────────────── */}
        {isActive && (
          <div className="flex items-center justify-center gap-8 py-4 bg-black">
            {/* Torch button */}
            {torchSupported && (
              <button
                onClick={toggleTorch}
                className="flex flex-col items-center gap-1.5 group"
                aria-label={torchOn ? "Turn off flashlight" : "Turn on flashlight"}
              >
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                    torchOn
                      ? "bg-yellow-400/30 ring-2 ring-yellow-400/50"
                      : "bg-white/12 group-hover:bg-white/22"
                  }`}
                >
                  {torchOn ? (
                    <ZapOff size={22} className="text-yellow-300" />
                  ) : (
                    <Zap size={22} className="text-white" />
                  )}
                </div>
                <span className="text-[10px] text-white/55 font-medium">
                  {torchOn ? "Flash Off" : "Flash On"}
                </span>
              </button>
            )}

            {/* Camera switch button */}
            {devices.length > 1 && (
              <button
                onClick={switchCamera}
                className="flex flex-col items-center gap-1.5 group"
                aria-label="Switch camera"
              >
                <div className="w-12 h-12 rounded-full bg-white/12 flex items-center justify-center group-hover:bg-white/22 transition-colors">
                  <RefreshCw size={22} className="text-white" />
                </div>
                <span className="text-[10px] text-white/55 font-medium">Switch</span>
              </button>
            )}

            {/* When only one camera and no torch, show a placeholder so the bottom bar isn't empty */}
            {!torchSupported && devices.length <= 1 && (
              <p className="text-white/30 text-[10px]">Point camera at barcode</p>
            )}
          </div>
        )}

        {/* ── Supported formats footer ─────────────────────────────────── */}
        {isActive && (
          <div className="pb-3 bg-black text-center">
            <p className="text-white/30 text-[9px] tracking-widest uppercase">
              Code128 · Code39 · EAN-13 · EAN-8 · UPC-A · UPC-E · QR
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
