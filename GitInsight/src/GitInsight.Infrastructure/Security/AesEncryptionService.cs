using GitInsight.Domain.Interfaces;
using System.Security.Cryptography;
using System.Text;

namespace GitInsight.Infrastructure.Security;

public sealed class AesEncryptionService(string masterKey) : IEncryptionService
{
    private readonly byte[] _key = NormalizeKey(masterKey);

    public string Encrypt(string plaintext)
    {
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var cipher = new byte[plaintextBytes.Length];
        var tag = new byte[16];

        using var aes = new AesGcm(_key, tag.Length);
        aes.Encrypt(nonce, plaintextBytes, cipher, tag);

        return $"v1:{Convert.ToBase64String(nonce)}:{Convert.ToBase64String(tag)}:{Convert.ToBase64String(cipher)}";
    }

    public string Decrypt(string cipherText)
    {
        var parts = cipherText.Split(':');
        if (parts.Length != 4)
        {
            throw new InvalidOperationException("Invalid cipher payload format.");
        }

        var nonce = Convert.FromBase64String(parts[1]);
        var tag = Convert.FromBase64String(parts[2]);
        var cipher = Convert.FromBase64String(parts[3]);
        var plaintext = new byte[cipher.Length];

        using var aes = new AesGcm(_key, tag.Length);
        aes.Decrypt(nonce, cipher, tag, plaintext);

        return Encoding.UTF8.GetString(plaintext);
    }

    private static byte[] NormalizeKey(string rawKey)
    {
        if (string.IsNullOrWhiteSpace(rawKey))
        {
            throw new InvalidOperationException("Encryption key is not configured.");
        }

        try
        {
            var decoded = Convert.FromBase64String(rawKey);
            if (IsValidAesKeyLength(decoded.Length))
            {
                return decoded;
            }
        }
        catch (FormatException)
        {
            // Not Base64; fall back to deterministic derivation below.
        }

        var utf8Bytes = Encoding.UTF8.GetBytes(rawKey);
        if (IsValidAesKeyLength(utf8Bytes.Length))
        {
            return utf8Bytes;
        }

        // Deterministic fallback: derive a 32-byte AES-256 key from the configured value.
        return SHA256.HashData(utf8Bytes);
    }

    private static bool IsValidAesKeyLength(int length)
        => length is 16 or 24 or 32;
}
