export async function removeImageBackground(
	imageSrc: string,
	tolerance = 42
): Promise<string> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = "anonymous";
		img.onload = () => {
			const canvas = document.createElement("canvas");
			canvas.width = img.naturalWidth || img.width;
			canvas.height = img.naturalHeight || img.height;
			const ctx = canvas.getContext("2d");
			if (!ctx) return resolve(imageSrc);

			ctx.drawImage(img, 0, 0);
			const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
			const data = imageData.data;
			const w = canvas.width;
			const h = canvas.height;

			// Sample the 4 corners to detect the dominant background color
			const corners = [
				0,
				(w - 1) * 4,
				(h - 1) * w * 4,
				((h - 1) * w + (w - 1)) * 4,
			];
			let rSum = 0,
				gSum = 0,
				bSum = 0;
			for (const idx of corners) {
				rSum += data[idx];
				gSum += data[idx + 1];
				bSum += data[idx + 2];
			}
			const bgR = rSum / 4;
			const bgG = gSum / 4;
			const bgB = bSum / 4;

			// Flood-fill from outer border pixels so interior matching colors remain intact
			const visited = new Uint8Array(w * h);
			const queue = new Int32Array(w * h);
			let head = 0,
				tail = 0;

			const pushIfBg = (x: number, y: number) => {
				if (x < 0 || x >= w || y < 0 || y >= h) return;
				const pos = y * w + x;
				if (visited[pos]) return;
				visited[pos] = 1;

				const idx = pos * 4;
				const dist = Math.hypot(
					data[idx] - bgR,
					data[idx + 1] - bgG,
					data[idx + 2] - bgB
				);
				if (dist <= tolerance) {
					data[idx + 3] = 0;
					queue[tail++] = pos;
				} else if (dist <= tolerance * 1.45) {
					const alphaRatio = (dist - tolerance) / (tolerance * 0.45);
					data[idx + 3] = Math.round(data[idx + 3] * Math.min(1, alphaRatio));
				}
			};

			for (let x = 0; x < w; x++) {
				pushIfBg(x, 0);
				pushIfBg(x, h - 1);
			}
			for (let y = 0; y < h; y++) {
				pushIfBg(0, y);
				pushIfBg(w - 1, y);
			}

			while (head < tail) {
				const pos = queue[head++];
				const x = pos % w;
				const y = (pos - x) / w;
				pushIfBg(x + 1, y);
				pushIfBg(x - 1, y);
				pushIfBg(x, y + 1);
				pushIfBg(x, y - 1);
			}

			ctx.putImageData(imageData, 0, 0);
			resolve(canvas.toDataURL("image/png"));
		};
		img.onerror = () => reject(new Error("Could not process image"));
		img.src = imageSrc;
	});
}
