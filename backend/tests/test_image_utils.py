from PIL import Image
import pytest

from backend.image_utils import compress_image


class TestImageUtils:
    def test_compress_jpeg(self):
        img = Image.new("RGB", (2000, 2000), color="red")
        import io

        out = io.BytesIO()
        img.save(out, format="JPEG")
        raw = out.getvalue()

        result, name = compress_image(raw, "test.jpg")
        assert name.endswith(".jpg")
        assert len(result) < len(raw)

        res_img = Image.open(io.BytesIO(result))
        assert res_img.size[0] <= 1920
        assert res_img.size[1] <= 1920

    def test_compress_png_with_alpha(self):
        img = Image.new("RGBA", (100, 100), color=(255, 0, 0, 128))
        import io

        out = io.BytesIO()
        img.save(out, format="PNG")
        raw = out.getvalue()

        result, name = compress_image(raw, "test.png")
        assert name.endswith(".png")

        res_img = Image.open(io.BytesIO(result))
        assert res_img.mode == "RGBA"
        assert res_img.size == (100, 100)

    def test_compress_webp(self):
        img = Image.new("RGB", (500, 500), color="blue")
        import io

        out = io.BytesIO()
        img.save(out, format="WEBP")
        raw = out.getvalue()

        result, name = compress_image(raw, "test.webp")
        assert name.endswith(".webp")

    def test_unsupported_extension_passthrough(self):
        raw = b"not an image"
        with pytest.raises(ValueError, match="Формат файла не поддерживается"):
            compress_image(raw, "virus.exe")

    def test_corrupt_bytes_passthrough(self):
        raw = b"\xff\xd8\xff\x00" + b"\x00" * 100
        with pytest.raises(
            ValueError, match="Не удалось обработать изображение"
        ):
            compress_image(raw, "broken.jpg")

    def test_tiff_is_not_accepted_as_png(self):
        import io

        raw = io.BytesIO()
        Image.new("RGB", (4, 4)).save(raw, format="TIFF")
        with pytest.raises(ValueError):
            compress_image(raw.getvalue(), "image.png")
