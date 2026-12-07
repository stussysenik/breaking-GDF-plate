{
  description = "breakfloor dev environment";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-parts.url = "github:hercules-ci/flake-parts";
  };

  outputs = inputs@{ flake-parts, ... }:
    flake-parts.lib.mkFlake { inherit inputs; } {
      systems = [ "x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin" ];

      perSystem = { pkgs, ... }: {
        devShells.default = pkgs.mkShell {
          packages = with pkgs; [
            python312
            uv
            nodejs_22
            git
          ];

          shellHook = ''
            echo "python $(python --version 2>&1 | cut -d' ' -f2) | uv $(uv --version 2>&1 | head -1) | node $(node --version)"
          '';
        };
      };
    };
}
