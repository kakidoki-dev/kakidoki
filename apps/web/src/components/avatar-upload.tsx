
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type AvatarUploadProps = {
  currentAvatarUrl: string | null;
  fallbackLetter: string;
};

const CROP_SIZE = 260;
const OUTPUT_SIZE = 512;

export default function AvatarUpload({
  currentAvatarUrl,
  fallbackLetter,
}: AvatarUploadProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    currentAvatarUrl
  );

  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string | null>(
    currentAvatarUrl
  );

  const [position, setPosition] = useState({ x: 50, y: 50 });
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [cropError, setCropError] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const originalFileRef = useRef<File | null>(null);
  const cropChangedRef = useRef(false);

  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startPositionX: 50,
    startPositionY: 50,
  });

  function markCropChanged() {
    cropChangedRef.current = true;
    setCropError("");
  }

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Please choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Your profile picture must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    for (const url of new Set([previewUrl, originalPreviewUrl])) {
      if (url?.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    }

    const url = URL.createObjectURL(file);

    originalFileRef.current = file;
    cropChangedRef.current = false;

    setPreviewUrl(url);
    setOriginalPreviewUrl(url);
    setPosition({ x: 50, y: 50 });
    setRotation(0);
    setZoom(1);
    setSelectedFileName(file.name);
    setCropError("");
  }

  function handlePointerDown(
    event: React.PointerEvent<HTMLDivElement>
  ) {
    if (!originalPreviewUrl) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    dragRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      startPositionX: position.x,
      startPositionY: position.y,
    };
  }

  function handlePointerMove(
    event: React.PointerEvent<HTMLDivElement>
  ) {
    if (!dragRef.current.active) return;

    const image = imageRef.current;
    if (!image) return;

    const scale = Math.max(
      CROP_SIZE / image.naturalWidth,
      CROP_SIZE / image.naturalHeight
    );

    const overflowX =
      image.naturalWidth * scale - CROP_SIZE;

    const overflowY =
      image.naturalHeight * scale - CROP_SIZE;

    const deltaX = event.clientX - dragRef.current.startX;
    const deltaY = event.clientY - dragRef.current.startY;

    const nextX =
      overflowX > 0
        ? dragRef.current.startPositionX -
          (deltaX / overflowX) * 100
        : 50;

    const nextY =
      overflowY > 0
        ? dragRef.current.startPositionY -
          (deltaY / overflowY) * 100
        : 50;

    const newPosition = {
      x: Math.max(0, Math.min(100, nextX)),
      y: Math.max(0, Math.min(100, nextY)),
    };

    if (
      newPosition.x !== position.x ||
      newPosition.y !== position.y
    ) {
      markCropChanged();
      setPosition(newPosition);
    }
  }

  function handlePointerUp() {
    dragRef.current.active = false;
  }

  function handleRotationChange(value: number) {
    setRotation(value);
    markCropChanged();
  }

  function handleZoomChange(value: number) {
    setZoom(value);
    markCropChanged();
  }

  function resetCrop() {
    setPosition({ x: 50, y: 50 });
    setRotation(0);
    setZoom(1);
    markCropChanged();
  }

  const saveCroppedImage = useCallback(async () => {
    const shouldCrop =
      originalFileRef.current !== null || cropChangedRef.current;

    const image = imageRef.current;
    const input = inputRef.current;

    if (!shouldCrop) return;

    if (!image || !input) {
      throw new Error("Unable to prepare the profile picture crop.");
    }

    if (!image.complete) {
      await new Promise<void>((resolve, reject) => {
        image.addEventListener("load", () => resolve(), {
          once: true,
        });

        image.addEventListener(
          "error",
          () =>
            reject(
              new Error("Unable to load the selected profile picture.")
            ),
          { once: true }
        );
      });
    }

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("Unable to load the selected profile picture.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("Unable to prepare the profile picture crop.");
    }

    let sourceX = 0;
    let sourceY = 0;
    let sourceSize = 0;

    if (image.naturalWidth > image.naturalHeight) {
      sourceSize = image.naturalHeight;
      sourceX =
        ((image.naturalWidth - sourceSize) * position.x) / 100;
    } else {
      sourceSize = image.naturalWidth;
      sourceY =
        ((image.naturalHeight - sourceSize) * position.y) / 100;
    }

    // Draw the selected square crop to a temporary canvas.
    const temporaryCanvas = document.createElement("canvas");
    temporaryCanvas.width = OUTPUT_SIZE;
    temporaryCanvas.height = OUTPUT_SIZE;

    const temporaryContext = temporaryCanvas.getContext("2d");

    if (!temporaryContext) {
      throw new Error("Unable to prepare the profile picture crop.");
    }

    temporaryContext.drawImage(
      image,
      sourceX,
      sourceY,
      sourceSize,
      sourceSize,
      0,
      0,
      OUTPUT_SIZE,
      OUTPUT_SIZE
    );

    // Apply rotation and zoom.
    const radians = (rotation * Math.PI) / 180;

    const rotationCoverage =
      Math.abs(rotation % 180) > 0.01 ? Math.SQRT2 : 1;

    const finalScale = rotationCoverage * zoom;

    context.translate(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2);
    context.rotate(radians);
    context.scale(finalScale, finalScale);

    context.drawImage(
      temporaryCanvas,
      -OUTPUT_SIZE / 2,
      -OUTPUT_SIZE / 2,
      OUTPUT_SIZE,
      OUTPUT_SIZE
    );

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.92);
    });

    if (!blob) {
      throw new Error("Unable to create the profile picture crop.");
    }

    const croppedFile = new File(
      [blob],
      "avatar.jpg",
      { type: "image/jpeg" }
    );

    const transfer = new DataTransfer();
    transfer.items.add(croppedFile);
    input.files = transfer.files;

    originalFileRef.current = null;
    cropChangedRef.current = false;

    const croppedUrl = URL.createObjectURL(croppedFile);

    setPreviewUrl(croppedUrl);
    setOriginalPreviewUrl(croppedUrl);
    setPosition({ x: 50, y: 50 });
    setRotation(0);
    setZoom(1);
  }, [position, rotation, zoom]);

  useEffect(() => {
    const form = inputRef.current?.form;

    if (!form) return;

    const profileForm = form;

    function handleSubmit(event: SubmitEvent) {
      if (!originalFileRef.current && !cropChangedRef.current) {
        return;
      }

      event.preventDefault();
      setCropError("");

      void saveCroppedImage()
        .then(() => {
          profileForm.requestSubmit(event.submitter);
        })
        .catch((error: unknown) => {
          setCropError(
            error instanceof Error
              ? error.message
              : "Unable to crop the selected profile picture."
          );
        });
    }

    profileForm.addEventListener("submit", handleSubmit);

    return () => {
      profileForm.removeEventListener("submit", handleSubmit);
    };
  }, [saveCroppedImage]);

  const rotationCoverage =
    Math.abs(rotation % 180) > 0.01 ? Math.SQRT2 : 1;

  const imageTransform = `rotate(${rotation}deg) scale(${rotationCoverage * zoom})`;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        {/* Interactive crop editor */}
        <div>
          <p className="mb-3 text-sm font-medium text-gray-300">
            Adjust your image
          </p>

          <div
            className="relative aspect-square w-full max-w-[260px] touch-none cursor-grab overflow-hidden rounded-xl border border-white/20 bg-[#222] active:cursor-grabbing"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {originalPreviewUrl ? (
              <img
                ref={imageRef}
                crossOrigin="anonymous"
                src={originalPreviewUrl}
                alt="Image being cropped"
                draggable={false}
                className="pointer-events-none h-full w-full select-none object-cover"
                style={{
                  objectPosition: `${position.x}% ${position.y}%`,
                  transform: imageTransform,
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-6xl font-bold text-[#e6a23c]">
                {fallbackLetter}
              </div>
            )}

            {/* 3x3 grid */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, index) => (
                <div
                  key={index}
                  className="border border-white/50"
                />
              ))}
            </div>

            {/* Circular crop guide */}
            <div className="pointer-events-none absolute inset-[12%] rounded-full border-2 border-white shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" />
          </div>

          <p className="mt-2 text-xs text-gray-500">
            Drag the image to reposition it inside the circle.
          </p>
        </div>

        {/* Circular preview */}
        <div>
          <p className="mb-3 text-sm font-medium text-gray-300">
            Profile picture preview
          </p>

          <div className="flex aspect-square w-full max-w-[260px] items-center justify-center rounded-xl border border-white/10 bg-[#1c1c1c]">
            {previewUrl ? (
              <div className="relative h-40 w-40 overflow-hidden rounded-full border-2 border-[#e6a23c]">
                <img
                  src={originalPreviewUrl ?? previewUrl}
                  alt="Final profile picture preview"
                  className="h-full w-full object-cover"
                  style={{
                    objectPosition: `${position.x}% ${position.y}%`,
                    transform: imageTransform,
                  }}
                />
              </div>
            ) : (
              <div className="flex h-40 w-40 items-center justify-center rounded-full bg-[#e6a23c] text-5xl font-bold text-black">
                {fallbackLetter}
              </div>
            )}
          </div>

          <p className="mt-2 text-xs text-gray-500">
            Your preview updates as you adjust the image.
          </p>
        </div>
      </div>

      {/* Rotation control */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="avatar-rotation"
            className="text-sm font-medium text-gray-300"
          >
            Rotate image
          </label>

          <span className="text-sm text-gray-400">
            {rotation}°
          </span>
        </div>

        <input
          id="avatar-rotation"
          type="range"
          min="-180"
          max="180"
          step="1"
          value={rotation}
          onChange={(event) =>
            handleRotationChange(Number(event.target.value))
          }
          className="w-full accent-[#e6a23c]"
        />

        <div className="flex justify-between text-xs text-gray-500">
          <span>-180°</span>
          <span>0°</span>
          <span>180°</span>
        </div>
      </div>

      {/* Zoom control */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="avatar-zoom"
            className="text-sm font-medium text-gray-300"
          >
            Zoom
          </label>

          <span className="text-sm text-gray-400">
            {zoom.toFixed(1)}x
          </span>
        </div>

        <input
          id="avatar-zoom"
          type="range"
          min="1"
          max="3"
          step="0.1"
          value={zoom}
          onChange={(event) =>
            handleZoomChange(Number(event.target.value))
          }
          className="w-full accent-[#e6a23c]"
        />

        <div className="flex justify-between text-xs text-gray-500">
          <span>1x</span>
          <span>3x</span>
        </div>
      </div>

      <button
        type="button"
        onClick={resetCrop}
        className="rounded-lg border border-white/20 px-4 py-2 text-sm text-gray-300 transition hover:bg-white/10"
      >
        Reset image adjustments
      </button>

      {/* File input */}
      <div>
        <label
  htmlFor="avatar"
  className="mb-2 block text-sm font-medium text-gray-300"
>
  Choose a profile picture
  <span className="ml-2 text-xs font-normal text-gray-500">
    (Optional)
  </span>
</label>

<p className="mb-3 text-xs text-gray-500">
  You can leave this empty and save your profile without changing
  your current picture.
</p>

        <input
          ref={inputRef}
          id="avatar"
          type="file"
          name="avatar"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="block w-full text-sm text-gray-400 file:mr-4 file:rounded-lg file:border-0 file:bg-[#e6a23c] file:px-4 file:py-2 file:font-semibold file:text-black hover:file:bg-[#f0b44f]"
        />

        {selectedFileName && (
          <p className="mt-2 text-xs text-gray-500">
            Selected: {selectedFileName}
          </p>
        )}

        {cropError && (
          <p role="alert" className="mt-2 text-xs text-red-400">
            {cropError}
          </p>
        )}
      </div>
    </div>
  );
}
