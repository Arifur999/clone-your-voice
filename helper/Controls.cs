using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace VoiceTtsHelper
{
    // The colours and shapes of the website (src/app/globals.css).
    static class Look
    {
        public static readonly Color Primary = Color.FromArgb(0, 107, 97);
        public static readonly Color PrimaryHover = Color.FromArgb(0, 90, 82);
        public static readonly Color Foreground = Color.FromArgb(10, 10, 10);
        public static readonly Color Muted = Color.FromArgb(99, 99, 99);
        public static readonly Color MutedSurface = Color.FromArgb(245, 245, 245);
        public static readonly Color Border = Color.FromArgb(229, 229, 229);
        public static readonly Color Destructive = Color.FromArgb(200, 0, 16);

        static readonly float Scale;

        static Look()
        {
            using (Graphics screen = Graphics.FromHwnd(IntPtr.Zero)) Scale = screen.DpiX / 96f;
        }

        // A size on a normal screen, for this screen.
        public static int Size(double pixels)
        {
            return (int)Math.Round(pixels * Scale);
        }

        // Nirmala UI is the font for Bangla that comes with Windows. The sizes are in pixels.
        public static Font Text(bool isBangla, double size, FontStyle style)
        {
            return new Font(isBangla ? "Nirmala UI" : "Segoe UI", (float)(size * Scale), style, GraphicsUnit.Pixel);
        }

        public static GraphicsPath Rounded(RectangleF box, float radius)
        {
            float d = radius * 2;
            GraphicsPath path = new GraphicsPath();
            path.AddArc(box.X, box.Y, d, d, 180, 90);
            path.AddArc(box.Right - d, box.Y, d, d, 270, 90);
            path.AddArc(box.Right - d, box.Bottom - d, d, d, 0, 90);
            path.AddArc(box.X, box.Bottom - d, d, d, 90, 90);
            path.CloseFigure();
            return path;
        }

        // The six bars of the logo (src/app/icon.svg), on a grid of 24.
        public static void DrawLogo(Graphics graphics, RectangleF box)
        {
            float[] bars = { 2, 10, 13, 6, 6, 17, 10, 3, 21, 14, 8, 15, 18, 5, 18, 22, 10, 13 };
            float unit = box.Width / 24f;
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (Pen pen = new Pen(Primary, 2.4f * unit) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                for (int i = 0; i < bars.Length; i += 3)
                {
                    float x = box.X + bars[i] * unit;
                    graphics.DrawLine(pen, x, box.Y + bars[i + 1] * unit, x, box.Y + bars[i + 2] * unit);
                }
            }
        }
    }

    sealed class Logo : Control
    {
        public Logo()
        {
            DoubleBuffered = true;
            TabStop = false;
        }

        public override Size GetPreferredSize(Size proposed)
        {
            return new Size(Look.Size(24), Look.Size(24));
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Look.DrawLogo(e.Graphics, new RectangleF(0, 0, Width, Height));
        }
    }

    // Text that takes as many lines as it needs.
    sealed class Line : Label
    {
        const TextFormatFlags Flags = TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix | TextFormatFlags.NoPadding;

        public Line()
        {
            AutoSize = false;
            UseMnemonic = false;
        }

        // A folder stays on one line, with dots for what does not fit.
        public bool IsPath;

        TextFormatFlags Style
        {
            get { return IsPath ? Flags & ~TextFormatFlags.WordBreak | TextFormatFlags.SingleLine | TextFormatFlags.PathEllipsis : Flags; }
        }

        public override Size GetPreferredSize(Size proposed)
        {
            if (Text.Length == 0) return Size.Empty;
            Size limit = new Size(proposed.Width > 0 ? proposed.Width : int.MaxValue, int.MaxValue);
            Size needed = TextRenderer.MeasureText(Text, Font, limit, Style);
            return new Size(needed.Width, needed.Height);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            TextRenderer.DrawText(e.Graphics, Text, Font, ClientRectangle, ForeColor, Style | TextFormatFlags.VerticalCenter);
        }
    }

    sealed class AppButton : Button
    {
        bool isPrimary;
        bool isHovered;

        public AppButton(bool isPrimary)
        {
            this.isPrimary = isPrimary;
            SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
            UseMnemonic = false;
            Cursor = Cursors.Hand;
        }

        public bool IsPrimary
        {
            set { isPrimary = value; }
        }

        public override Size GetPreferredSize(Size proposed)
        {
            return new Size(TextRenderer.MeasureText(Text, Font).Width + Look.Size(28), Look.Size(36));
        }

        protected override void OnMouseEnter(EventArgs e)
        {
            isHovered = true;
            base.OnMouseEnter(e);
            Invalidate();
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            isHovered = false;
            base.OnMouseLeave(e);
            Invalidate();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            Graphics graphics = e.Graphics;
            graphics.Clear(Parent == null ? Color.White : Parent.BackColor);
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Color fill = isPrimary ? (isHovered ? Look.PrimaryHover : Look.Primary) : (isHovered ? Look.MutedSurface : Color.White);
            Color text = isPrimary ? Color.White : Look.Foreground;
            if (!Enabled)
            {
                fill = Look.MutedSurface;
                text = Look.Muted;
            }
            using (GraphicsPath path = Look.Rounded(new RectangleF(1, 1, Width - 3, Height - 3), (Height - 3) / 2f))
            using (SolidBrush brush = new SolidBrush(fill))
            using (Pen pen = new Pen(Focused && ShowFocusCues ? Look.Foreground : isPrimary && Enabled ? fill : Look.Border, Focused && ShowFocusCues ? Look.Size(2) : 1))
            {
                graphics.FillPath(brush, path);
                graphics.DrawPath(pen, path);
            }
            TextRenderer.DrawText(graphics, Text, Font, ClientRectangle, text, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPrefix);
        }
    }

    // A text field with the round border of the website.
    sealed class AppField : Panel
    {
        const int SetCueBanner = 0x1501;

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        static extern IntPtr SendMessage(IntPtr window, int message, IntPtr isShownWhenFocused, string text);

        public readonly TextBox Box = new TextBox();

        public AppField()
        {
            DoubleBuffered = true;
            BackColor = Color.White;
            Box.BorderStyle = BorderStyle.None;
            Box.GotFocus += delegate { Invalidate(); };
            Box.LostFocus += delegate { Invalidate(); };
            Controls.Add(Box);
        }

        // Shown in grey as long as it is empty.
        public void ShowExample(string text)
        {
            SendMessage(Box.Handle, SetCueBanner, new IntPtr(1), text);
        }

        public override Size GetPreferredSize(Size proposed)
        {
            return new Size(proposed.Width, Box.PreferredHeight + Look.Size(18));
        }

        protected override void OnLayout(LayoutEventArgs e)
        {
            int side = Look.Size(16);
            Box.SetBounds(side, (Height - Box.PreferredHeight) / 2, Math.Max(0, Width - side * 2), Box.PreferredHeight);
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (GraphicsPath path = Look.Rounded(new RectangleF(1, 1, Width - 3, Height - 3), (Height - 3) / 2f))
            using (Pen pen = new Pen(Box.Focused ? Look.Primary : Look.Border, Box.Focused ? Look.Size(2) : 1)) e.Graphics.DrawPath(pen, path);
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            Invalidate();
        }
    }

    // Puts what is visible in it below each other, over its whole width.
    class Column : Panel
    {
        readonly int gap;

        public Column(int gap)
        {
            this.gap = Look.Size(gap);
            DoubleBuffered = true;
            BackColor = Color.White;
        }

        int Arrange(int width, bool isReal)
        {
            int y = Padding.Top;
            int inner = Math.Max(0, width - Padding.Horizontal);
            foreach (Control child in Controls)
            {
                if (!IsShown(child)) continue;
                int height = child.GetPreferredSize(new Size(inner, 0)).Height;
                if (isReal) child.SetBounds(Padding.Left, y, inner, height);
                y += height + gap;
            }
            return Math.Max(0, y - gap) + Padding.Bottom;
        }

        // Control.Visible is also false while the window itself is closed.
        public static bool IsShown(Control child)
        {
            return !(child.Tag is bool) || (bool)child.Tag;
        }

        public static void Show(Control child, bool isShown)
        {
            child.Tag = isShown;
            child.Visible = isShown;
        }

        public override Size GetPreferredSize(Size proposed)
        {
            return new Size(proposed.Width, Arrange(proposed.Width, false));
        }

        protected override void OnLayout(LayoutEventArgs e)
        {
            Arrange(Width, true);
        }

        // After a new text or font. By itself, Windows only does this for what changes its size.
        public void ArrangeAll()
        {
            ArrangeAll(this);
        }

        static void ArrangeAll(Control parent)
        {
            parent.PerformLayout();
            foreach (Control child in parent.Controls) ArrangeAll(child);
            parent.Invalidate();
        }
    }

    // A column with a round border around it.
    sealed class Card : Column
    {
        public Card() : base(10)
        {
            Padding = new Padding(Look.Size(16));
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (GraphicsPath path = Look.Rounded(new RectangleF(0, 0, Width - 1, Height - 1), Look.Size(10)))
            using (Pen pen = new Pen(Look.Border)) e.Graphics.DrawPath(pen, path);
        }

        protected override void OnResize(EventArgs e)
        {
            base.OnResize(e);
            Invalidate();
        }
    }

    // Puts what is visible in it next to each other. One of them may take the room that is left.
    sealed class Row : Panel
    {
        readonly int gap = Look.Size(10);
        readonly Control wide;

        public Row(Control wide, params Control[] children)
        {
            this.wide = wide;
            BackColor = Color.White;
            Controls.AddRange(children);
        }

        int WidthLeft(int width)
        {
            int left = width + gap;
            foreach (Control child in Controls)
            {
                if (Column.IsShown(child)) left -= gap + (child == wide ? 0 : child.GetPreferredSize(Size.Empty).Width);
            }
            return Math.Max(0, left);
        }

        Size Measure(Control child, int width)
        {
            Size size = child.GetPreferredSize(child == wide ? new Size(WidthLeft(width), 0) : Size.Empty);
            return child == wide ? new Size(WidthLeft(width), size.Height) : size;
        }

        public override Size GetPreferredSize(Size proposed)
        {
            int height = 0;
            foreach (Control child in Controls)
            {
                if (Column.IsShown(child)) height = Math.Max(height, Measure(child, proposed.Width).Height);
            }
            return new Size(proposed.Width, height);
        }

        protected override void OnLayout(LayoutEventArgs e)
        {
            int x = 0;
            foreach (Control child in Controls)
            {
                if (!Column.IsShown(child)) continue;
                Size size = Measure(child, Width);
                child.SetBounds(x, (Height - size.Height) / 2, size.Width, size.Height);
                x += size.Width + gap;
            }
        }
    }

    // A round light: teal when all is well.
    sealed class Dot : Control
    {
        public Dot()
        {
            DoubleBuffered = true;
            TabStop = false;
        }

        public override Size GetPreferredSize(Size proposed)
        {
            return new Size(Look.Size(10), Look.Size(10));
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (SolidBrush brush = new SolidBrush(ForeColor)) e.Graphics.FillEllipse(brush, 0, 0, Width - 1, Height - 1);
        }
    }

    sealed class Bar : Control
    {
        int percent;

        public Bar()
        {
            DoubleBuffered = true;
            TabStop = false;
            AccessibleRole = AccessibleRole.ProgressBar;
        }

        public int Percent
        {
            get { return percent; }
            set
            {
                percent = value;
                Invalidate();
            }
        }

        public override Size GetPreferredSize(Size proposed)
        {
            return new Size(proposed.Width, Look.Size(8));
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Fill(e.Graphics, Width - 1, Look.Border);
            Fill(e.Graphics, Math.Max(Height, (Width - 1) * percent / 100), Look.Primary);
        }

        void Fill(Graphics graphics, int width, Color color)
        {
            using (GraphicsPath path = Look.Rounded(new RectangleF(0, 0, width, Height - 1), (Height - 1) / 2f))
            using (SolidBrush brush = new SolidBrush(color)) graphics.FillPath(brush, path);
        }
    }
}
