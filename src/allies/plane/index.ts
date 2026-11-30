import "../../categories/aircraft";
import { getAlly, registerAlly } from "../../engine/registry";
import type { AllyFile } from "../../types";
import file from "./ally.json";
import svg from "./ally.svg?raw";
import css from "./ally.css?inline";

if (!getAlly(file.id)) registerAlly({ file: file as AllyFile, svg, css });
